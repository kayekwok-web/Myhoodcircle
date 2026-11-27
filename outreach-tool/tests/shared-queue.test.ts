import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "../src/lib/db.ts";
import { LIMITS } from "../src/lib/constants.ts";
import { previewRecipients, queueStatus, startRun, stepQueue } from "../src/lib/sending.ts";
import { fakeLive, makeContact, openGate, resetQueue } from "./helpers.ts";

const origin = "http://127.0.0.1:43200";
let n = 0;
const govIds = async (count: number, tag: string) => {
  const ids: number[] = [];
  for (let i = 0; i < count; i++) ids.push(await makeContact("government", `${tag}${++n}@queue.gov.uk`));
  return ids;
};
const orgIds = async (count: number, tag: string) => {
  const ids: number[] = [];
  for (let i = 0; i < count; i++) ids.push(await makeContact("organisation", `${tag}${++n}@queue-org.org.uk`, { corporate: true }));
  return ids;
};

async function withEnv<T>(name: string, value: string, fn: () => Promise<T>): Promise<T> {
  const before = process.env[name];
  process.env[name] = value;
  try {
    return await fn();
  } finally {
    if (before === undefined) delete process.env[name];
    else process.env[name] = before;
  }
}

test("one queue sends the oldest email first across runs, each with its own template", async () => {
  await resetQueue();
  const sent: { to: string; subject: string }[] = [];
  const config = fakeLive(sent);
  const gov = await govIds(3, "a");
  const orgs = await orgIds(2, "b");
  await startRun({ campaign: "A", ids: gov, subject: "Gov subject", body: "Body", requestOrigin: origin, config });
  await stepQueue({ config });
  assert.equal(sent.length, 1);

  await startRun({ campaign: "B", ids: orgs, subject: "Org subject", body: "Body", requestOrigin: origin, config });
  for (let i = 0; i < 6; i++) {
    await openGate();
    await stepQueue({ config });
  }
  assert.equal(sent.length, 5);
  assert.deepEqual(
    sent.map((s) => s.subject),
    ["Gov subject", "Gov subject", "Gov subject", "Org subject", "Org subject"],
  );
  const rows = await sql<{ campaign: string; recipient: string }>("select campaign, recipient from send_log order by id");
  assert.deepEqual(rows.map((r) => r.campaign), ["A", "A", "A", "B", "B"]);
  assert.equal(new Set(sent.map((s) => s.to)).size, 5);

  const status = await queueStatus({ config });
  assert.equal(status.active, false);
  assert.ok(status.runs.every((r) => r.status === "done"));
});

test("the combined rate stays at one send per gap, however many runs are queued", async () => {
  await resetQueue();
  const sent: { to: string; subject: string }[] = [];
  const config = fakeLive(sent);
  await startRun({ campaign: "A", ids: await govIds(2, "r1-"), subject: "One", body: "Body", requestOrigin: origin, config });
  await startRun({ campaign: "A", ids: await govIds(2, "r2-"), subject: "Two", body: "Body", requestOrigin: origin, config });
  await startRun({ campaign: "B", ids: await orgIds(2, "r3-"), subject: "Three", body: "Body", requestOrigin: origin, config });

  const first = await stepQueue({ config });
  assert.equal(sent.length, 1);
  assert.equal(first.waitMs, 6000);
  for (let i = 0; i < 5; i++) {
    const held = await stepQueue({ config });
    assert.equal(sent.length, 1, "no second send inside the gap");
    assert.ok(held.waitMs > 0 && held.waitMs <= 6000, `waitMs ${held.waitMs}`);
    assert.equal(held.queued, 5);
  }

  await openGate();
  await Promise.all([stepQueue({ config }), stepQueue({ config }), stepQueue({ config }), stepQueue({ config })]);
  assert.equal(sent.length, 2, "simultaneous callers still share one slot");

  const stamps = await sql<{ n: string }>("select count(*) as n from app_settings where key like 'send_gate:%'");
  assert.equal(Number(stamps[0].n), 1, "one gate for all runs");
});

test("dry-runs keep their quick batches across runs and ignore the live gap", async () => {
  await resetQueue();
  await withEnv("OUTREACH_SEND_GAP_SECONDS", "60", async () => {
    await startRun({ campaign: "A", ids: await govIds(3, "d1-"), subject: "Dry one", body: "Body", requestOrigin: origin });
    await startRun({ campaign: "B", ids: await orgIds(4, "d2-"), subject: "Dry two", body: "Body", requestOrigin: origin });
    const step = await stepQueue();
    assert.equal(step.mode, "dry-run");
    assert.equal(step.waitMs, LIMITS.batchDelayMs);
    const done = step.runs.reduce((sum, r) => sum + r.done, 0);
    assert.equal(done, LIMITS.batchSize);
    assert.equal(step.queued, 7 - LIMITS.batchSize);
    const log = await sql<{ campaign: string; mode: string; result: string }>("select campaign, mode, result from send_log order by id");
    assert.ok(log.every((l) => l.mode === "dry-run" && l.result === "dry-run"));
    assert.deepEqual(log.map((l) => l.campaign), ["A", "A", "A", "B", "B"]);
    const held = await stepQueue();
    assert.ok(held.waitMs > 0 && held.waitMs <= LIMITS.batchDelayMs);
    await openGate();
    const last = await stepQueue();
    assert.equal(last.active, false);
  });
});

test("the daily cap counts what is already queued and skips the rest of every run once reached", async () => {
  await resetQueue();
  await withEnv("OUTREACH_MAX_PER_DAY", "3", async () => {
    const sent: { to: string; subject: string }[] = [];
    const config = fakeLive(sent);
    await startRun({ campaign: "A", ids: await govIds(2, "c1-"), subject: "Cap one", body: "Body", requestOrigin: origin, config });
    const orgs = await orgIds(2, "c2-");
    await assert.rejects(
      () => startRun({ campaign: "B", ids: orgs, subject: "Cap two", body: "Body", requestOrigin: origin, config }),
      /waiting in the send queue/,
    );
    await startRun({ campaign: "B", ids: [orgs[0]], subject: "Cap two", body: "Body", requestOrigin: origin, config });

    await stepQueue({ config });
    assert.equal(sent.length, 1);
    await sql(
      "insert into send_log (recipient, campaign, kind, mode, result) values ('x@a.gov.uk', 'A', 'campaign', 'live', 'sent'), ('y@a.gov.uk', 'A', 'campaign', 'live', 'sent')",
    );
    await openGate();
    const capped = await stepQueue({ config });
    assert.equal(sent.length, 1, "nothing more is sent once the cap is reached");
    assert.equal(capped.active, false);
    assert.match(capped.message, /Daily send limit/);
    const skipped = await sql<{ detail: string }>("select detail from send_queue where state = 'skipped'");
    assert.equal(skipped.length, 2);
    assert.ok(skipped.every((s) => s.detail === "Daily send limit reached"));
  });
});

test("the suppression list still applies in the shared queue, and queued contacts cannot be queued twice", async () => {
  await resetQueue();
  const sent: { to: string; subject: string }[] = [];
  const config = fakeLive(sent);
  const [blocked, fine] = await govIds(2, "s1-");
  const [org] = await orgIds(1, "s2-");
  await startRun({ campaign: "A", ids: [blocked, fine], subject: "Supp one", body: "Body", requestOrigin: origin, config });
  await startRun({ campaign: "B", ids: [org], subject: "Supp two", body: "Body", requestOrigin: origin, config });

  const again = await previewRecipients("A", [blocked, fine]);
  assert.equal(again.eligible.length, 0);
  assert.match(again.excluded[0].reason, /waiting in the send queue/);
  await assert.rejects(() => startRun({ campaign: "A", ids: [fine], subject: "Again", body: "Body", requestOrigin: origin, config }), /None of the selected/);

  const blockedEmail = await sql<{ contact: string }>("select contact from contacts where id = $1", [blocked]);
  await sql("insert into suppressions (email) values ($1) on conflict do nothing", [blockedEmail[0].contact.toLowerCase()]);
  for (let i = 0; i < 4; i++) {
    await openGate();
    await stepQueue({ config });
  }
  assert.deepEqual(sent.map((s) => s.subject), ["Supp one", "Supp two"]);
  assert.ok(!sent.some((s) => s.to === blockedEmail[0].contact.toLowerCase()));
  const skipped = await sql<{ state: string }>("select state from send_queue where contact_id = $1", [blocked]);
  assert.equal(skipped[0].state, "skipped");
});

test("runs started in another sending mode are cancelled, and stuck sends are marked failed", async () => {
  await resetQueue();
  const sent: { to: string; subject: string }[] = [];
  const live = fakeLive(sent);
  await startRun({ campaign: "A", ids: await govIds(2, "m1-"), subject: "Live only", body: "Body", requestOrigin: origin, config: live });
  const afterSwitch = await stepQueue();
  assert.equal(sent.length, 0);
  assert.equal(afterSwitch.active, false);
  assert.ok(afterSwitch.runs.every((r) => r.status === "cancelled"));

  await resetQueue();
  const ids = await govIds(1, "m2-");
  const run = await startRun({ campaign: "A", ids, subject: "Stuck", body: "Body", requestOrigin: origin });
  await sql("update send_queue set state = 'sending', updated_at = now() - interval '10 minutes' where run_id = $1", [run.runId]);
  const status = await stepQueue();
  assert.equal(status.active, false);
  const rows = await sql<{ state: string }>("select state from send_queue where run_id = $1", [run.runId]);
  assert.equal(rows[0].state, "failed");
});
