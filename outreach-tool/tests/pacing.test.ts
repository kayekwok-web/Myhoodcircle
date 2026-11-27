import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "../src/lib/db.ts";
import { DEFAULT_SEND_GAP_SECONDS, LIMITS, MAX_SEND_GAP_SECONDS, sendPacing } from "../src/lib/constants.ts";
import { stepRun } from "../src/lib/sending.ts";

function withGap<T>(value: string | undefined, fn: () => T): T {
  const before = process.env.OUTREACH_SEND_GAP_SECONDS;
  if (value === undefined) delete process.env.OUTREACH_SEND_GAP_SECONDS;
  else process.env.OUTREACH_SEND_GAP_SECONDS = value;
  try {
    return fn();
  } finally {
    if (before === undefined) delete process.env.OUTREACH_SEND_GAP_SECONDS;
    else process.env.OUTREACH_SEND_GAP_SECONDS = before;
  }
}

test("live sends default to one email every 6 seconds, about 10 a minute", () => {
  const live = withGap(undefined, () => sendPacing("live"));
  assert.equal(DEFAULT_SEND_GAP_SECONDS, 6);
  assert.deepEqual(live, { batchSize: 1, delayMs: 6000 });
  assert.equal(60000 / live.delayMs, 10);
});

test("the live gap is adjustable with OUTREACH_SEND_GAP_SECONDS and bad values fall back", () => {
  assert.equal(withGap("12", () => sendPacing("live").delayMs), 12000);
  assert.equal(withGap("0", () => sendPacing("live").delayMs), 6000);
  assert.equal(withGap("abc", () => sendPacing("live").delayMs), 6000);
  assert.equal(withGap("-4", () => sendPacing("live").delayMs), 6000);
  assert.equal(withGap("100000", () => sendPacing("live").delayMs), MAX_SEND_GAP_SECONDS * 1000);
});

test("dry-runs keep the quick batches and ignore the live gap", () => {
  const dry = withGap("30", () => sendPacing("dry-run"));
  assert.deepEqual(dry, { batchSize: LIMITS.batchSize, delayMs: LIMITS.batchDelayMs });
});

test("a live run is held back until the gap has passed, without sending anything", async () => {
  const run = await sql<{ id: string }>(
    `insert into send_runs (campaign, subject, body, mode, base_url, total, last_step_at)
     values ('A', 'Hi', 'Body', 'live', 'https://example.org', 1, now()) returning id`,
  );
  const runId = Number(run[0].id);
  const progress = await stepRun(runId);
  assert.equal(progress.status, "running");
  assert.ok(progress.waitMs > 0 && progress.waitMs <= 6000, `waitMs ${progress.waitMs}`);
  assert.equal(progress.done, 0);
  const log = await sql<{ n: string }>("select count(*) as n from send_log where run_id = $1", [runId]);
  assert.equal(Number(log[0].n), 0);
});
