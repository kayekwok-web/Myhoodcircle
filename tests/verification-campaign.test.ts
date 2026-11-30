import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { DEFAULT_CAMPAIGN_CONFIG } from "../src/lib/campaign-config.ts";
import { runEmailWorker, type Mailer } from "../src/lib/email-queue.ts";
import { readMailConfig } from "../src/lib/mail-config.ts";
import { markProfileVerified } from "../src/lib/organiser-profiles.ts";
import {
  campaignSendGuard,
  runCampaign,
  setCampaignPaused,
  type CampaignDeps,
} from "../src/lib/verification-campaign.ts";
import { insertProfile, insertUser, makeDb, type TestDb } from "./helpers/db.ts";

let db: TestDb;
const deps: CampaignDeps = {
  cfg: { ...DEFAULT_CAMPAIGN_CONFIG, batchSize: 2 },
  ctx: { baseUrl: "https://mhc.test", operatorName: "Test Operator" },
  secret: "test-secret",
};
const mailCfg = { ...readMailConfig({}), delayMs: 0, batchSize: 100 };
const d = (iso: string) => new Date(iso);

const sent: { to: string; subject: string; text: string; headers: Record<string, string> }[] = [];
const mailer: Mailer = async (m) => {
  sent.push({ to: m.to, subject: m.subject, text: m.text, headers: m.headers });
  return { id: `id-${sent.length}` };
};

async function deliver(now: Date) {
  return runEmailWorker(db, mailer, mailCfg, {
    now: () => now,
    guard: campaignSendGuard(db, deps, () => now),
  });
}

async function statusOf(id: string): Promise<string> {
  return (await db.query<{ status: string }>(`select status from organiser_profiles where id = $1`, [id]))[0].status;
}

before(async () => {
  db = await makeDb();
});
after(async () => {
  await db.close();
});

test("full year: first email, reminder, hide, notice, and unhide on verification", async () => {
  const owner = await insertUser(db, "owner@example.com");
  const stale = await insertProfile(db, owner, { name: "Stale Org", lastVerifiedAt: d("2026-02-01T00:00:00Z") });
  const recent = await insertProfile(db, owner, { name: "Recent Org", lastVerifiedAt: d("2026-10-15T00:00:00Z") });
  const quick = await insertProfile(db, owner, { name: "Quick Org", lastVerifiedAt: d("2026-01-01T00:00:00Z") });
  const hiddenAlready = await insertProfile(db, owner, { name: "Gone Org", status: "hidden", lastVerifiedAt: null });

  // Before the campaign opens nothing is queued, however often the job runs.
  let summary = await runCampaign(db, deps, d("2026-11-30T12:00:00Z"));
  assert.equal(summary.firstQueued, 0);

  // 1 Dec: stale and quick are emailed (batch size 2 forces a second batch inside one run).
  const dec1 = d("2026-12-01T09:00:00Z");
  summary = await runCampaign(db, deps, dec1);
  assert.equal(summary.firstQueued, 2);
  const again = await runCampaign(db, deps, dec1);
  assert.equal(again.firstQueued, 0, "running again must not queue a second email");

  await deliver(dec1);
  assert.equal(sent.length, 2);
  assert.ok(sent.every((m) => m.subject.startsWith("Yearly check: confirm ")));
  assert.ok(sent.some((m) => m.subject === "Yearly check: confirm Stale Org on My Hood Circle"));
  assert.ok(sent[0].headers["List-Unsubscribe"]);
  assert.ok(sent[0].text.includes("/verify/profile/"));
  assert.ok(!sent[0].text.toLowerCase().includes("verified until"));

  // "Quick" verifies on their own.
  await markProfileVerified(db, quick, d("2026-12-03T10:00:00Z"));

  // Day 14: reminder goes only to the profile that has not verified.
  const dec15 = d("2026-12-15T09:00:00Z");
  summary = await runCampaign(db, deps, dec15);
  assert.equal(summary.remindersQueued, 1);
  await deliver(dec15);
  assert.equal(sent.length, 3);
  assert.ok(sent[2].subject.startsWith("Reminder: Yearly check"));

  // Hide job before the earliest hide date does nothing.
  summary = await runCampaign(db, deps, d("2026-12-31T00:00:00Z"));
  assert.equal(summary.hidden, 0);

  // Give the stale profile a co-organiser so the hidden-profile notice has a recipient.
  const helper = await insertUser(db, "helper@example.com", "Helper");
  const activity = await db.query<{ id: string }>(
    `insert into user_activities (slug, name, organisation_name, owner_user_id, organiser_profile_id)
     values ('a-1', 'Run club', 'Stale Org', $1, $2) returning id`,
    [owner, stale],
  );
  await db.query(
    `insert into activity_co_organisers (activity_id, invited_email, user_id, status)
     values ($1, 'helper@example.com', $2, 'accepted')`,
    [activity[0].id, helper],
  );
  await db.query(
    `insert into user_coupons (slug, owner_user_id, title, merchant_name, offer, organiser_profile_id)
     values ('c-1', $1, 'Coffee', 'Cafe', '10% off', $2)`,
    [owner, stale],
  );

  // After 1 Jan and 14 days after the reminder: hidden, once.
  const jan = d("2027-01-02T09:00:00Z");
  summary = await runCampaign(db, deps, jan);
  assert.equal(summary.hidden, 1);
  assert.equal(summary.noticesQueued, 1);
  assert.equal(await statusOf(stale), "hidden");
  assert.equal(await statusOf(quick), "active");
  assert.equal(await statusOf(recent), "active", "never-emailed profile must stay visible");
  assert.equal(await statusOf(hiddenAlready), "hidden");

  const coupon = await db.query<{ paused_at: unknown; payment_required: boolean }>(
    `select paused_at, payment_required from user_coupons where slug = 'c-1'`,
  );
  assert.ok(coupon[0].paused_at);
  assert.equal(coupon[0].payment_required, true);

  // The notice reaches the co-organiser only after the hide, once.
  const before = sent.length;
  await deliver(jan);
  const notice = sent.slice(before);
  assert.equal(notice.length, 1);
  assert.equal(notice[0].to, "helper@example.com");
  assert.ok(notice[0].text.includes("Stale Org's profile is currently hidden."));
  assert.ok(notice[0].text.includes("publish them under your own profile."));
  const rerun = await runCampaign(db, deps, d("2027-01-03T09:00:00Z"));
  assert.equal(rerun.noticesQueued, 0);
  assert.equal(rerun.hidden, 0);

  // Verifying unhides, but the coupon stays paused until it is paid for again.
  await markProfileVerified(db, stale, d("2027-01-05T09:00:00Z"));
  assert.equal(await statusOf(stale), "active");
  const after = await db.query<{ paused_at: unknown }>(`select paused_at from user_coupons where slug = 'c-1'`);
  assert.ok(after[0].paused_at);
});

test("pausing stops both the emails and the hide job", async () => {
  const owner = await insertUser(db, "owner2@example.com");
  const p = await insertProfile(db, owner, { name: "Paused Org", lastVerifiedAt: d("2026-01-01T00:00:00Z") });
  await setCampaignPaused(db, true);
  const now = d("2027-03-01T09:00:00Z");
  const summary = await runCampaign(db, deps, now);
  assert.equal(summary.paused, true);
  assert.equal(summary.firstQueued, 0);
  assert.equal(await statusOf(p), "active");
  await setCampaignPaused(db, false);
});

test("a profile whose first email was queued but never sent is never hidden", async () => {
  const owner = await insertUser(db, "owner3@example.com");
  const p = await insertProfile(db, owner, { name: "Bounced Org", lastVerifiedAt: d("2026-01-01T00:00:00Z") });
  // Mark the address as bounced before the campaign runs, so the worker skips it.
  await db.query(
    `insert into email_address_status (email, status) select email, 'failed' from organiser_profiles where id = $1`,
    [p],
  );
  const dec = d("2027-12-01T09:00:00Z");
  await runCampaign(db, deps, dec);
  await deliver(dec);
  const later = d("2028-03-01T09:00:00Z");
  const summary = await runCampaign(db, deps, later);
  assert.equal(summary.remindersQueued >= 0, true);
  assert.equal(await statusOf(p), "active");
});

test("the send-time guard skips a first email when the profile verified in the meantime", async () => {
  const owner = await insertUser(db, "owner4@example.com");
  const p = await insertProfile(db, owner, { name: "Late Org", lastVerifiedAt: d("2026-01-01T00:00:00Z") });
  const now = d("2028-12-01T09:00:00Z");
  await runCampaign(db, deps, now);
  const count = sent.length;
  await markProfileVerified(db, p, d("2028-12-01T09:30:00Z"));
  await deliver(d("2028-12-01T10:00:00Z"));
  assert.ok(!sent.slice(count).some((m) => m.subject.includes("Late Org")));
  const row = await db.query<{ status: string }>(
    `select status from email_queue where payload->>'profileId' = $1`,
    [p],
  );
  assert.equal(row[0].status, "skipped");
});
