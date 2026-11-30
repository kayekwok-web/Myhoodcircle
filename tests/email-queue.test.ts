import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import {
  SendError,
  enqueueEmail,
  handleProviderEvent,
  markAddressUnsubscribed,
  retryDelayMs,
  runEmailWorker,
  type Mailer,
} from "../src/lib/email-queue.ts";
import { readMailConfig } from "../src/lib/mail-config.ts";
import { signToken, verifyToken } from "../src/lib/signed-token.ts";
import { defaultShowDomain, emailDomainOf, isFreeWebmail, isValidEmail, normaliseEmail } from "../src/lib/webmail.ts";
import { makeDb, type TestDb } from "./helpers/db.ts";

let db: TestDb;
const cfg = { ...readMailConfig({}), delayMs: 0, batchSize: 50, retryBaseMs: 1000 };
const t0 = new Date("2027-01-10T10:00:00Z");
const later = (ms: number) => new Date(t0.getTime() + ms);
const ok: Mailer = async () => ({ id: "provider-1" });

before(async () => {
  db = await makeDb();
});
after(async () => {
  await db.close();
});

async function statusOf(id: number | null) {
  return (await db.query<{ status: string; attempts: number; last_error: string | null }>(
    `select status, attempts, last_error from email_queue where id = $1`,
    [id],
  ))[0];
}

const base = { kind: "test", subject: "Hello", text: "Hi" };

test("dedupe key makes a second enqueue a no-op", async () => {
  const a = await enqueueEmail(db, { ...base, to: "dupe@example.com", dedupeKey: "k1" }, t0);
  const b = await enqueueEmail(db, { ...base, to: "dupe@example.com", dedupeKey: "k1" }, t0);
  assert.equal(a.duplicate, false);
  assert.equal(b.duplicate, true);
});

test("a transient failure retries with backoff, then sends", async () => {
  const { id } = await enqueueEmail(db, { ...base, to: "retry@example.com" }, t0);
  let calls = 0;
  const flaky: Mailer = async (m) => {
    if (m.to !== "retry@example.com") return { id: "other" };
    calls += 1;
    if (calls === 1) throw new SendError("provider 503", false);
    return { id: "p2" };
  };
  const first = await runEmailWorker(db, flaky, cfg, { now: () => t0 });
  assert.equal(first.retrying, 1);
  assert.equal((await statusOf(id)).status, "pending");

  const tooEarly = await runEmailWorker(db, flaky, cfg, { now: () => later(500) });
  assert.equal(tooEarly.sent + tooEarly.retrying, 0);

  const second = await runEmailWorker(db, flaky, cfg, { now: () => later(retryDelayMs(1, 1000) + 1) });
  assert.equal(second.sent, 1);
  assert.equal((await statusOf(id)).status, "sent");
});

test("a permanent failure stops at once, and attempts are capped", async () => {
  const permanent = await enqueueEmail(db, { ...base, to: "perm@example.com" }, t0);
  const capped = await enqueueEmail(db, { ...base, to: "cap@example.com", maxAttempts: 2 }, t0);
  const failing: Mailer = async (m) => {
    throw new SendError("nope", m.to.startsWith("perm"));
  };
  await runEmailWorker(db, failing, cfg, { now: () => t0 });
  assert.equal((await statusOf(permanent.id)).status, "failed");
  assert.equal((await statusOf(capped.id)).status, "pending");
  await runEmailWorker(db, failing, cfg, { now: () => later(10 * 60 * 1000) });
  assert.equal((await statusOf(capped.id)).status, "failed");
});

test("the guard can skip an email for good or defer it without using an attempt", async () => {
  const skipMe = await enqueueEmail(db, { ...base, to: "skip@example.com" }, t0);
  const deferMe = await enqueueEmail(db, { ...base, to: "defer@example.com" }, t0);
  const guard = async (e: { to_email: string }) =>
    e.to_email === "skip@example.com" ? "no longer needed" : e.to_email === "defer@example.com" ? { deferMs: 60_000 } : null;
  const summary = await runEmailWorker(db, ok, cfg, { now: () => t0, guard });
  assert.equal(summary.skipped >= 1, true);
  assert.equal(summary.deferred >= 1, true);
  assert.equal((await statusOf(skipMe.id)).status, "skipped");
  const deferred = await statusOf(deferMe.id);
  assert.equal(deferred.status, "pending");
  assert.equal(deferred.attempts, 0);
});

test("bounce and complaint events stop later mail to that address", async () => {
  assert.equal(await handleProviderEvent(db, { type: "email.delivered", data: { to: ["x@example.com"] } }), 0);
  assert.equal(await handleProviderEvent(db, { type: "email.bounced", data: { to: ["Bounce@Example.com"] } }), 1);
  const { id } = await enqueueEmail(db, { ...base, to: "bounce@example.com" }, later(60 * 60 * 1000));
  const summary = await runEmailWorker(db, ok, cfg, { now: () => later(60 * 60 * 1000) });
  assert.ok(summary.skipped >= 1);
  assert.equal((await statusOf(id)).status, "skipped");
});

test("unsubscribing never overrides a bounce record", async () => {
  await markAddressUnsubscribed(db, "bounce@example.com");
  const rows = await db.query<{ status: string }>(`select status from email_address_status where email = 'bounce@example.com'`);
  assert.equal(rows[0].status, "failed");
});

test("signed tokens round-trip, expire and reject tampering", () => {
  const token = signToken({ p: "yearly", s: "profile-1", e: t0.getTime() + 1000 }, "secret");
  assert.deepEqual(verifyToken(token, "secret", t0), { p: "yearly", s: "profile-1", e: t0.getTime() + 1000 });
  assert.equal(verifyToken(token, "other", t0), null);
  assert.equal(verifyToken(token, "secret", later(2000)), null);
  const [body, sig] = token.split(".");
  assert.equal(verifyToken(`${body}x.${sig}`, "secret", t0), null);
  assert.equal(verifyToken("garbage", "secret", t0), null);
  assert.ok(verifyToken(signToken({ p: "unsub", s: "a@b.co" }, "secret"), "secret", later(1e12)));
});

test("webmail helpers", () => {
  assert.equal(normaliseEmail("  Foo@Example.COM "), "foo@example.com");
  assert.equal(isValidEmail("a@b.co"), true);
  assert.equal(isValidEmail("a@b"), false);
  assert.equal(emailDomainOf("x@Hackney.gov.uk"), "hackney.gov.uk");
  assert.equal(isFreeWebmail("someone@gmail.com"), true);
  assert.equal(defaultShowDomain("someone@gmail.com"), false);
  assert.equal(defaultShowDomain("info@hackney.gov.uk"), true);
});
