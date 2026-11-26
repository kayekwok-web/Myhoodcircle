import assert from "node:assert/strict";
import { test } from "node:test";
import { EMPTY_ACTIVITY_FORM, reuseTemplate } from "../src/lib/activity-form.ts";
import { activityRow, buildSections, couponRow, mergeRows } from "../src/lib/schedule.ts";
import type { Activity, Coupon } from "../src/lib/types.ts";

const TODAY = "2026-11-26";

function activity(id: string, start: string, over: Partial<Activity> = {}): Activity {
  return {
    id,
    slug: id,
    name: `Activity ${id}`,
    organisationId: "org-1",
    organisationName: "Org One",
    description: "Bring a mat",
    keywords: ["yoga"],
    places: [{ id: "p", name: "Village hall", note: "side door", lat: 51, lng: 0 }],
    occurrences: [{ id: `${id}-o`, startsAt: start, endsAt: start }],
    published: true,
    ...over,
  } as unknown as Activity;
}

function coupon(id: string, validUntil?: string, over: Partial<Coupon> = {}): Coupon {
  return {
    id,
    slug: id,
    title: `Coupon ${id}`,
    merchantName: "Cafe",
    offer: "Free cookie",
    validUntil,
    ...over,
  } as unknown as Coupon;
}

const all = { kind: "all", ownership: "all", query: "" } as const;

test("2027 items are upcoming, not past; past is grouped by year, newest first", () => {
  const rows = [
    activityRow(activity("a2027", "2027-02-01T10:00:00Z"), "own", TODAY),
    activityRow(activity("a2026", "2026-03-01T10:00:00Z"), "own", TODAY),
    activityRow(activity("a2025", "2025-03-01T10:00:00Z"), "own", TODAY),
    activityRow(activity("a2019", "2019-03-01T10:00:00Z"), "own", TODAY),
    activityRow(activity("today", "2026-11-26T09:00:00Z"), "own", TODAY),
  ];
  const s = buildSections(rows, all, TODAY);
  assert.deepEqual(s.upcoming.map((r) => r.id), ["today", "a2027"]);
  assert.deepEqual(s.past.map((g) => g.year), [2026, 2025, 2019]);
});

test("coupons sort by expiry; no-expiry coupons go last in upcoming", () => {
  const rows = [
    couponRow(coupon("never"), "own"),
    couponRow(coupon("late", "2027-01-10"), "own"),
    couponRow(coupon("soon", "2026-12-01"), "own"),
    couponRow(coupon("old", "2026-01-01"), "own"),
  ];
  const s = buildSections(rows, all, TODAY);
  assert.deepEqual(s.upcoming.map((r) => r.id), ["soon", "late", "never"]);
  assert.deepEqual(s.past.flatMap((g) => g.rows.map((r) => r.id)), ["old"]);
});

test("drafts are their own section and never appear in upcoming or past", () => {
  const rows = [
    activityRow(activity("d1", "2026-12-01T10:00:00Z", { published: false }), "own", TODAY),
    couponRow(coupon("d2", undefined, { draft: true }), "own"),
    activityRow(activity("live", "2026-12-02T10:00:00Z"), "own", TODAY),
  ];
  const s = buildSections(rows, all, TODAY);
  assert.deepEqual(s.drafts.map((r) => r.id).sort(), ["d1", "d2"]);
  assert.deepEqual(s.upcoming.map((r) => r.id), ["live"]);
  assert.equal(s.past.length, 0);
});

test("search covers all row text and the filters apply to every section", () => {
  const rows = [
    activityRow(activity("a1", "2026-12-02T10:00:00Z"), "own", TODAY),
    activityRow(activity("a2", "2025-12-02T10:00:00Z", { keywords: ["chess"] }), "own", TODAY),
    couponRow(coupon("c1", "2026-12-05"), "saved"),
  ];
  assert.deepEqual(buildSections(rows, { ...all, query: "village hall" }, TODAY).upcoming.map((r) => r.id), ["a1"]);
  assert.deepEqual(buildSections(rows, { ...all, query: "chess" }, TODAY).past.flatMap((g) => g.rows.map((r) => r.id)), ["a2"]);
  assert.deepEqual(buildSections(rows, { ...all, query: "free cookie" }, TODAY).upcoming.map((r) => r.id), ["c1"]);
  assert.deepEqual(buildSections(rows, { ...all, kind: "coupon" }, TODAY).upcoming.map((r) => r.id), ["c1"]);
  assert.deepEqual(buildSections(rows, { ...all, ownership: "own" }, TODAY).upcoming.map((r) => r.id), ["a1"]);
  assert.equal(buildSections(rows, { ...all, query: "zzz" }, TODAY).upcoming.length, 0);
});

test("Reuse only on past own activities; saved rows can be unsaved instead", () => {
  const own = activityRow(activity("mine", "2025-01-01T10:00:00Z"), "own", TODAY);
  const saved = activityRow(activity("theirs", "2025-01-01T10:00:00Z"), "saved", TODAY);
  const draft = activityRow(activity("dr", "2025-01-01T10:00:00Z", { published: false }), "own", TODAY);
  assert.equal(own.reuseHref, "/activities/new?reuse=mine");
  assert.equal(saved.reuseHref, null);
  assert.equal(saved.favouriteKey, "activity:theirs");
  assert.equal(draft.reuseHref, null);
  assert.equal(couponRow(coupon("c", "2025-01-01"), "own").reuseHref, null);
});

test("an item that is both own and saved shows once, as own", () => {
  const rows = mergeRows([
    activityRow(activity("x", "2026-12-02T10:00:00Z"), "saved", TODAY),
    activityRow(activity("x", "2026-12-02T10:00:00Z"), "own", TODAY),
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].ownership, "own");
});

test("reuseTemplate clears the coupon link and moves dates forward by whole weeks", () => {
  const now = new Date("2026-11-26T12:00:00Z");
  const form = {
    ...EMPTY_ACTIVITY_FORM,
    name: "Lunch Club",
    couponId: "coupon-1",
    repeatUntil: "2026-12-31",
    startsAt: "2025-01-07T10:00:00.000Z",
    endsAt: "2025-01-07T11:30:00.000Z",
  };
  const { form: out, shifted } = reuseTemplate(form, now);
  assert.equal(shifted, true);
  assert.equal(out.couponId, "");
  assert.equal(out.repeatUntil, "");
  assert.equal(out.name, "Lunch Club");
  const start = new Date(out.startsAt);
  const end = new Date(out.endsAt);
  assert.ok(start.getTime() > now.getTime());
  assert.equal(start.getUTCDay(), new Date(form.startsAt).getUTCDay());
  assert.equal(end.getTime() - start.getTime(), 90 * 60_000);
});

test("reuseTemplate with no dates leaves them empty", () => {
  const { form, shifted } = reuseTemplate({ ...EMPTY_ACTIVITY_FORM, couponId: "c" });
  assert.equal(shifted, false);
  assert.equal(form.startsAt, "");
  assert.equal(form.couponId, "");
});
