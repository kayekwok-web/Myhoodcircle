import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_CAMPAIGN_CONFIG, readCampaignConfig } from "../src/lib/campaign-config.ts";
import {
  campaignYearFor,
  isEligibleForFirstEmail,
  isEligibleProfile,
  isReminderDue,
  shouldHide,
  subtractMonths,
  type ProfileFacts,
  type StateFacts,
} from "../src/lib/verification-rules.ts";

const cfg = DEFAULT_CAMPAIGN_CONFIG;
const d = (iso: string) => new Date(iso);

const profile = (over: Partial<ProfileFacts> = {}): ProfileFacts => ({
  status: "active",
  isDefault: false,
  lastVerifiedAt: d("2026-03-01T00:00:00Z"),
  ...over,
});

const state = (over: Partial<StateFacts> = {}): StateFacts => ({
  firstEmailQueuedAt: d("2026-12-01T01:00:00Z"),
  firstEmailSentAt: d("2026-12-01T02:00:00Z"),
  reminderQueuedAt: d("2026-12-15T01:00:00Z"),
  reminderSentAt: d("2026-12-15T02:00:00Z"),
  verifiedInCampaignAt: null,
  ...over,
});

test("config values come from the environment with safe defaults", () => {
  assert.deepEqual(readCampaignConfig({}), cfg);
  const custom = readCampaignConfig({
    MHC_CAMPAIGN_START: "11-15",
    MHC_CAMPAIGN_EARLIEST_HIDE: "02-01",
    MHC_CAMPAIGN_ELIGIBLE_AFTER_MONTHS: "3",
    MHC_CAMPAIGN_REMINDER_AFTER_DAYS: "7",
    MHC_CAMPAIGN_HIDE_AFTER_REMINDER_DAYS: "21",
    MHC_CAMPAIGN_BATCH_SIZE: "50",
  });
  assert.equal(custom.startMonth, 11);
  assert.equal(custom.startDay, 15);
  assert.equal(custom.earliestHideMonth, 2);
  assert.equal(custom.eligibleAfterMonths, 3);
  assert.equal(custom.reminderAfterDays, 7);
  assert.equal(custom.hideAfterReminderDays, 21);
  assert.equal(custom.batchSize, 50);
  assert.equal(readCampaignConfig({ MHC_CAMPAIGN_START: "nonsense" }).startMonth, 12);
});

test("subtractMonths clamps to short months", () => {
  assert.equal(subtractMonths(d("2026-08-31T00:00:00Z"), 6).toISOString(), "2026-02-28T00:00:00.000Z");
  assert.equal(subtractMonths(d("2026-12-01T00:00:00Z"), 6).toISOString(), "2026-06-01T00:00:00.000Z");
  assert.equal(subtractMonths(d("2026-02-10T00:00:00Z"), 6).toISOString(), "2025-08-10T00:00:00.000Z");
});

test("early January still belongs to the campaign that opened the previous December", () => {
  assert.equal(campaignYearFor(d("2026-12-01T00:00:00Z"), cfg), 2026);
  assert.equal(campaignYearFor(d("2027-01-05T00:00:00Z"), cfg), 2026);
  assert.equal(campaignYearFor(d("2027-11-30T23:59:59Z"), cfg), 2026);
  assert.equal(campaignYearFor(d("2027-12-01T00:00:00Z"), cfg), 2027);
});

test("eligible = active and last verified more than 6 months before sending", () => {
  const now = d("2026-12-01T09:00:00Z");
  assert.equal(isEligibleProfile(profile({ lastVerifiedAt: d("2026-05-31T00:00:00Z") }), cfg, now), true);
  assert.equal(isEligibleProfile(profile({ lastVerifiedAt: d("2026-06-01T09:00:00Z") }), cfg, now), true);
  assert.equal(isEligibleProfile(profile({ lastVerifiedAt: d("2026-06-02T00:00:00Z") }), cfg, now), false);
  assert.equal(isEligibleProfile(profile({ lastVerifiedAt: null }), cfg, now), true);
  assert.equal(isEligibleProfile(profile({ status: "hidden", lastVerifiedAt: null }), cfg, now), false);
  assert.equal(isEligibleProfile(profile({ isDefault: true, lastVerifiedAt: null }), cfg, now), false);
});

test("the threshold is configurable, not hard-coded", () => {
  const now = d("2026-12-01T09:00:00Z");
  const recent = profile({ lastVerifiedAt: d("2026-10-01T00:00:00Z") });
  assert.equal(isEligibleProfile(recent, cfg, now), false);
  assert.equal(isEligibleProfile(recent, { ...cfg, eligibleAfterMonths: 1 }, now), true);
});

test("no first email before the campaign opens or when one is already queued", () => {
  const p = profile({ lastVerifiedAt: null });
  assert.equal(isEligibleForFirstEmail(p, null, 2026, cfg, d("2026-11-30T23:00:00Z")), false);
  assert.equal(isEligibleForFirstEmail(p, null, 2026, cfg, d("2026-12-01T00:00:00Z")), true);
  assert.equal(isEligibleForFirstEmail(p, state(), 2026, cfg, d("2026-12-02T00:00:00Z")), false);
  // A campaign never emails people months after it opened (e.g. the previous year's, in November).
  assert.equal(isEligibleForFirstEmail(p, null, 2025, cfg, d("2026-11-30T12:00:00Z")), false);
  assert.equal(isEligibleForFirstEmail(p, null, 2026, cfg, d("2027-01-29T23:00:00Z")), true);
  assert.equal(isEligibleForFirstEmail(p, null, 2026, cfg, d("2027-01-30T00:00:00Z")), false);
});

test("reminder is due 14 days after the first email, once, and only if still unverified", () => {
  const first = state({ reminderQueuedAt: null, reminderSentAt: null });
  assert.equal(isReminderDue(profile(), first, cfg, d("2026-12-15T01:59:00Z")), false);
  assert.equal(isReminderDue(profile(), first, cfg, d("2026-12-15T02:00:00Z")), true);
  assert.equal(isReminderDue(profile(), state(), cfg, d("2026-12-20T00:00:00Z")), false);
  assert.equal(
    isReminderDue(profile({ lastVerifiedAt: d("2026-12-05T00:00:00Z") }), first, cfg, d("2026-12-20T00:00:00Z")),
    false,
  );
  assert.equal(
    isReminderDue(profile(), { ...first, verifiedInCampaignAt: d("2026-12-05T00:00:00Z") }, cfg, d("2026-12-20T00:00:00Z")),
    false,
  );
  // A first email that was queued but never sent cannot trigger a reminder.
  assert.equal(
    isReminderDue(profile(), { ...first, firstEmailSentAt: null }, cfg, d("2027-02-01T00:00:00Z")),
    false,
  );
});

test("hide: every condition is required", () => {
  const now = d("2027-01-02T00:00:00Z");
  assert.equal(shouldHide(profile(), state(), 2026, cfg, now, false), true);
});

test("hide: never when paused", () => {
  assert.equal(shouldHide(profile(), state(), 2026, cfg, d("2027-01-02T00:00:00Z"), true), false);
});

test("hide: a never-emailed profile is never hidden", () => {
  const now = d("2027-06-01T00:00:00Z");
  assert.equal(shouldHide(profile(), null, 2026, cfg, now, false), false);
  assert.equal(
    shouldHide(profile(), state({ firstEmailSentAt: null, reminderSentAt: null }), 2026, cfg, now, false),
    false,
  );
});

test("hide: queued but unsent emails do not count as received", () => {
  const now = d("2027-06-01T00:00:00Z");
  assert.equal(shouldHide(profile(), state({ reminderSentAt: null }), 2026, cfg, now, false), false);
  assert.equal(shouldHide(profile(), state({ firstEmailSentAt: null }), 2026, cfg, now, false), false);
});

test("hide: waits 14 days after the reminder was sent", () => {
  const s = state({ reminderSentAt: d("2027-01-03T12:00:00Z") });
  assert.equal(shouldHide(profile(), s, 2026, cfg, d("2027-01-17T11:59:00Z"), false), false);
  assert.equal(shouldHide(profile(), s, 2026, cfg, d("2027-01-17T12:00:00Z"), false), true);
});

test("hide: waits for the earliest hide date even if the reminder is old enough", () => {
  const s = state({ reminderSentAt: d("2026-12-02T00:00:00Z") });
  assert.equal(shouldHide(profile(), s, 2026, cfg, d("2026-12-31T23:59:00Z"), false), false);
  assert.equal(shouldHide(profile(), s, 2026, cfg, d("2027-01-01T00:00:00Z"), false), true);
});

test("hide: skips profiles verified after the first email", () => {
  const now = d("2027-01-20T00:00:00Z");
  assert.equal(
    shouldHide(profile({ lastVerifiedAt: d("2026-12-10T00:00:00Z") }), state(), 2026, cfg, now, false),
    false,
  );
  assert.equal(
    shouldHide(profile(), state({ verifiedInCampaignAt: d("2026-12-10T00:00:00Z") }), 2026, cfg, now, false),
    false,
  );
});

test("hide: ignores Myself and already hidden profiles", () => {
  const now = d("2027-01-20T00:00:00Z");
  assert.equal(shouldHide(profile({ isDefault: true }), state(), 2026, cfg, now, false), false);
  assert.equal(shouldHide(profile({ status: "hidden" }), state(), 2026, cfg, now, false), false);
});

test("hide: thresholds are configurable", () => {
  const s = state({ reminderSentAt: d("2027-01-03T00:00:00Z") });
  const now = d("2027-01-10T00:00:00Z");
  assert.equal(shouldHide(profile(), s, 2026, cfg, now, false), false);
  assert.equal(shouldHide(profile(), s, 2026, { ...cfg, hideAfterReminderDays: 7 }, now, false), true);
});
