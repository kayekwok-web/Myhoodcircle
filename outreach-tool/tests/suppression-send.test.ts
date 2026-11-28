import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "../src/lib/db.ts";
import { evaluateEligibility } from "../src/lib/campaign-rules.ts";
import { LIMITS } from "../src/lib/constants.ts";
import { getContactsByIds } from "../src/lib/contacts.ts";
import { capStatus, previewRecipients, startRun, stepQueue } from "../src/lib/sending.ts";
import { isSuppressed, recordOptOut } from "../src/lib/suppression.ts";
import { getTokenSecret, signToken, verifyToken } from "../src/lib/tokens.ts";
import { makeContact, openGate, resetQueue } from "./helpers.ts";

const origin = "http://127.0.0.1:43200";
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

test("opt-out adds the address to the suppression list and marks the contact", async () => {
  const id = await makeContact("government", "Planning@Opt.gov.uk");
  assert.equal(await isSuppressed("planning@opt.gov.uk"), false);
  await recordOptOut("PLANNING@opt.gov.uk");
  assert.equal(await isSuppressed("planning@opt.gov.uk"), true);
  const [contact] = await getContactsByIds([id]);
  assert.equal(contact.status, "unsubscribed");
});

test("suppressed addresses are not eligible and are excluded from a run", async () => {
  const suppressed = await makeContact("government", "events@supp.gov.uk");
  const fine = await makeContact("government", "events@fine.gov.uk");
  await recordOptOut("events@supp.gov.uk");
  assert.equal(evaluateEligibility({ category: "government", contact: "events@supp.gov.uk", status: "new", corporate_confirmed: false }, "government", true).ok, false);
  const preview = await previewRecipients("A", [suppressed, fine]);
  assert.deepEqual(preview.eligible.map((e) => e.id), [fine]);
});

test("an address suppressed after the run was queued is skipped at send time", async () => {
  const late = await makeContact("government", "info@late.gov.uk");
  const other = await makeContact("government", "info@other-late.gov.uk");
  await resetQueue();
  const run = await startRun({ campaign: "A", ids: [late, other], subject: "Hello {{name}}", body: "Body", requestOrigin: origin });
  assert.equal(run.mode, "dry-run");
  await sql("insert into suppressions (email) values ('info@late.gov.uk') on conflict do nothing");
  const progress = (await stepQueue()).runs.find((r) => r.runId === run.runId)!;
  assert.equal(progress.dryRun, 1);
  assert.equal(progress.skipped, 1);
  const log = await sql<{ recipient: string }>("select recipient from send_log where run_id = $1", [run.runId]);
  assert.deepEqual(log.map((l) => l.recipient), ["info@other-late.gov.uk"]);
});

test("organisations need the corporate tick before they can be emailed", async () => {
  const unticked = await makeContact("organisation", "info@charity-a.org.uk");
  const ticked = await makeContact("organisation", "info@charity-b.org.uk", { corporate: true });
  const preview = await previewRecipients("B", [unticked, ticked]);
  assert.deepEqual(preview.eligible.map((e) => e.id), [ticked]);
  assert.match(preview.excluded[0].reason, /not confirmed/);
});

test("category must match the campaign", async () => {
  const gov = await makeContact("government", "info@mismatch.gov.uk");
  const preview = await previewRecipients("B", [gov]);
  assert.equal(preview.eligible.length, 0);
});

test("dry-run never changes contact status, and steps respect the batch delay and size", async () => {
  await resetQueue();
  const ids: number[] = [];
  for (let i = 0; i < LIMITS.batchSize + 2; i++) ids.push(await makeContact("government", `info@batch${i}.gov.uk`));
  const run = await startRun({ campaign: "A", ids, subject: "Hi", body: "Body", requestOrigin: origin });
  const first = await stepQueue();
  assert.equal(first.runs.find((r) => r.runId === run.runId)!.done, LIMITS.batchSize);
  assert.equal(first.active, true);
  const tooSoon = await stepQueue();
  assert.ok(tooSoon.waitMs > 0);
  assert.equal(tooSoon.runs.find((r) => r.runId === run.runId)!.done, LIMITS.batchSize);
  await openGate();
  const second = await stepQueue();
  assert.equal(second.active, false);
  assert.equal(second.runs.find((r) => r.runId === run.runId)!.status, "done");
  const contacts = await getContactsByIds(ids);
  assert.ok(contacts.every((c) => c.status === "new"));
  await wait(1);
});

test("per-run cap is enforced", async () => {
  const ids = Array.from({ length: LIMITS.maxPerRun + 1 }, (_, i) => i + 100000);
  await assert.rejects(() => startRun({ campaign: "A", ids, subject: "Hi", body: "Body", requestOrigin: origin }), /limited to/);
});

test("daily cap is enforced from the send log", async () => {
  await sql("delete from send_log");
  const caps = await capStatus("dry-run");
  assert.equal(caps.remainingToday, LIMITS.maxPerDay);
  for (let i = 0; i < LIMITS.maxPerDay; i++) {
    await sql("insert into send_log (recipient, campaign, kind, mode, result) values ($1, 'A', 'campaign', 'dry-run', 'dry-run')", [`x${i}@a.gov.uk`]);
  }
  const id = await makeContact("government", "info@capped.gov.uk");
  await assert.rejects(() => startRun({ campaign: "A", ids: [id], subject: "Hi", body: "Body", requestOrigin: origin }), /daily limit/);
  await sql("delete from send_log");
});

test("signed unsubscribe tokens verify and reject tampering", async () => {
  const secret = await getTokenSecret();
  const token = signToken({ e: "a@b.org", c: 5 }, secret);
  assert.deepEqual(verifyToken(token, secret), { e: "a@b.org", c: 5 });
  const [body, sig] = token.split(".");
  const forged = `${Buffer.from(JSON.stringify({ e: "victim@x.org", c: 5 })).toString("base64url")}.${sig}`;
  assert.equal(verifyToken(forged, secret), null);
  assert.equal(verifyToken(`${body}.AAAA`, secret), null);
  assert.equal(verifyToken(token, "another-secret"), null);
  assert.equal(verifyToken("garbage", secret), null);
});
