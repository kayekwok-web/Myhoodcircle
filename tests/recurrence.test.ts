import assert from "node:assert/strict";
import { test } from "node:test";
import {
  expandOccurrences,
  normaliseWeekdays,
  resolveRepeatInput,
  repeatRunsPastYearEnd,
  repeatToPattern,
} from "../src/lib/recurrence.ts";

const NOW = new Date("2027-03-01T00:00:00Z");
const days = (list: { startsAt: string }[]) => list.map((o) => o.startsAt.slice(0, 10));

test("daily repeats every day for a number of times", () => {
  const pattern = repeatToPattern("daily");
  assert.ok(pattern);
  const out = expandOccurrences({
    idPrefix: "x",
    startsAt: "2027-03-01T10:00:00Z",
    endsAt: "2027-03-01T11:00:00Z",
    pattern,
    count: 3,
    now: NOW,
  });
  assert.deepEqual(days(out), ["2027-03-01", "2027-03-02", "2027-03-03"]);
});

test("weekly on chosen weekdays", () => {
  const pattern = repeatToPattern("weekly", [3, 1]);
  assert.deepEqual(pattern, { kind: "every", interval: 1, unit: "week", weekdays: [1, 3] });
  // 2027-03-03 is a Wednesday.
  const out = expandOccurrences({
    idPrefix: "x",
    startsAt: "2027-03-03T10:00:00Z",
    endsAt: "2027-03-03T11:00:00Z",
    pattern: pattern!,
    now: NOW,
    endsOn: "2027-03-17",
  });
  assert.deepEqual(days(out), ["2027-03-03", "2027-03-08", "2027-03-10", "2027-03-15", "2027-03-17"]);
});

test("skipped dates are left out but still use up a slot in the count", () => {
  const out = expandOccurrences({
    idPrefix: "x",
    startsAt: "2027-03-01T10:00:00Z",
    endsAt: "2027-03-01T11:00:00Z",
    pattern: repeatToPattern("weekly")!,
    count: 3,
    skip: ["2027-03-08"],
    now: NOW,
  });
  assert.deepEqual(days(out), ["2027-03-01", "2027-03-15"]);
});

test("monthly keeps the clock time across the UK clock change", () => {
  const out = expandOccurrences({
    idPrefix: "x",
    startsAt: "2027-03-15T10:00:00Z",
    endsAt: "2027-03-15T11:00:00Z",
    pattern: repeatToPattern("monthly")!,
    count: 2,
    now: NOW,
  });
  assert.deepEqual(
    out.map((o) => o.startsAt),
    ["2027-03-15T10:00:00.000Z", "2027-04-15T09:00:00.000Z"],
  );
});

test("an end time is optional for repeating activities", () => {
  const rule = resolveRepeatInput({ repeat: "weekly", startsAt: "2027-03-01T10:00:00Z", endsAt: null });
  assert.equal(rule.ok, true);
});

test("repeat until or number of times, not both required", () => {
  const byCount = resolveRepeatInput({ repeat: "daily", repeatCount: 5, startsAt: "2027-03-01T10:00:00Z" });
  assert.ok(byCount.ok && byCount.count === 5 && byCount.endsOn === "2027-12-31");
  const bad = resolveRepeatInput({ repeat: "daily", repeatCount: 0, startsAt: "2027-03-01T10:00:00Z" });
  assert.equal(bad.ok, false);
  const until = resolveRepeatInput({ repeat: "daily", repeatUntil: "2027-09-01", startsAt: "2027-03-01T10:00:00Z" });
  assert.ok(until.ok && until.endsOn === "2027-09-01");
});

test("a series stops at the end of the year it can cover", () => {
  const far = resolveRepeatInput({ repeat: "daily", repeatUntil: "2030-01-01", startsAt: "2027-03-01T10:00:00Z" });
  assert.ok(far.ok && far.endsOn === "2027-12-31");
  const many = resolveRepeatInput({ repeat: "weekly", repeatCount: 500, startsAt: "2027-03-01T10:00:00Z" });
  assert.ok(many.ok && many.endsOn === "2027-12-31" && many.count === 500);
});

test("the repeat tip shows only when the series would pass the end of the year", () => {
  const pattern = repeatToPattern("weekly");
  assert.ok(pattern);
  const startsAt = "2027-03-01T10:00:00Z";
  assert.equal(repeatRunsPastYearEnd({ startsAt, pattern, repeatUntil: "2027-06-01" }), false);
  assert.equal(repeatRunsPastYearEnd({ startsAt, pattern, repeatUntil: "2028-02-01" }), true);
  assert.equal(repeatRunsPastYearEnd({ startsAt, pattern, repeatCount: 10 }), false);
  assert.equal(repeatRunsPastYearEnd({ startsAt, pattern, repeatCount: 100 }), true);
  assert.equal(repeatRunsPastYearEnd({ startsAt, pattern }), false);
});

test("weekday lists are cleaned up", () => {
  assert.deepEqual(normaliseWeekdays([7, 1, 1, 9, 0, "x"]), [1, 7]);
});

import { expandSchedule, parseOccurrenceChanges } from "../src/lib/occurrence-overrides.ts";
import { formatRecurrence, parsePattern } from "../src/lib/recurrence.ts";
import type { RecurrencePattern } from "../src/lib/types.ts";

const EARLY = new Date("2027-01-01T00:00:00Z");
const run = (
  pattern: RecurrencePattern,
  startsAt: string,
  extra: Partial<Parameters<typeof expandOccurrences>[0]> = {},
) =>
  days(
    expandOccurrences({
      idPrefix: "x",
      startsAt,
      endsAt: startsAt,
      pattern,
      now: EARLY,
      limit: 12,
      ...extra,
    }),
  );

test("pattern A: every 3 months on the 31st skips months without a 31st", () => {
  const out = run({ kind: "every", interval: 1, unit: "month" }, "2027-01-31T10:00:00Z");
  assert.deepEqual(out.slice(0, 5), ["2027-01-31", "2027-03-31", "2027-05-31", "2027-07-31", "2027-08-31"]);
});

test("pattern A: every year on 29 February only happens in leap years", () => {
  const out = run({ kind: "every", interval: 1, unit: "year" }, "2028-02-29T10:00:00Z", { limit: 3 });
  assert.deepEqual(out, ["2028-02-29", "2032-02-29", "2036-02-29"]);
});

test("pattern B: the 31st of every month never moves to another day", () => {
  const out = run({ kind: "day_of_month", day: 31 }, "2027-01-01T10:00:00Z", { limit: 6 });
  assert.deepEqual(out, ["2027-01-31", "2027-03-31", "2027-05-31", "2027-07-31", "2027-08-31", "2027-10-31"]);
});

test("pattern B: the 30th skips February and a count only counts real dates", () => {
  const out = run({ kind: "day_of_month", day: 30 }, "2027-01-01T10:00:00Z", { count: 3 });
  assert.deepEqual(out, ["2027-01-30", "2027-03-30", "2027-04-30"]);
});

test("pattern B: yearly on a date starts at the next one on or after the start", () => {
  const out = run({ kind: "day_of_month", day: 25, month: 12 }, "2027-03-01T10:00:00Z", { limit: 2 });
  assert.deepEqual(out, ["2027-12-25", "2028-12-25"]);
});

test("pattern C: first Saturday and last Friday of the month", () => {
  assert.deepEqual(
    run({ kind: "nth_weekday", nth: "first", weekday: "saturday" }, "2027-01-01T10:00:00Z", { limit: 3 }),
    ["2027-01-02", "2027-02-06", "2027-03-06"],
  );
  assert.deepEqual(
    run({ kind: "nth_weekday", nth: "last", weekday: "friday" }, "2027-01-01T10:00:00Z", { limit: 3 }),
    ["2027-01-29", "2027-02-26", "2027-03-26"],
  );
});

test("pattern C: a start after this month's match begins next month", () => {
  const out = run({ kind: "nth_weekday", nth: "second", weekday: "monday" }, "2027-01-20T10:00:00Z", { limit: 2 });
  assert.deepEqual(out, ["2027-02-08", "2027-03-08"]);
});

test("patterns are validated", () => {
  assert.equal(parsePattern({ kind: "day_of_month", day: 32 }).ok, false);
  assert.equal(parsePattern({ kind: "day_of_month", day: 30, month: 2 }).ok, false);
  assert.equal(parsePattern({ kind: "every", interval: 0, unit: "week" }).ok, false);
  assert.equal(parsePattern({ kind: "nth_weekday", nth: "fifth", weekday: "monday" }).ok, false);
  assert.equal(parsePattern({ kind: "every", interval: 3, unit: "month" }).ok, true);
  const rule = resolveRepeatInput({
    pattern: { kind: "nth_weekday", nth: "last", weekday: "sunday" },
    startsAt: "2027-03-01T10:00:00Z",
  });
  assert.ok(rule.ok && rule.pattern?.kind === "nth_weekday");
});

test("recurrence is described in plain words", () => {
  assert.equal(formatRecurrence({ kind: "day_of_month", day: 31 }), "31st of every month");
  assert.equal(formatRecurrence({ kind: "day_of_month", day: 25, month: 12 }), "25th of December every year");
  assert.equal(formatRecurrence({ kind: "nth_weekday", nth: "last", weekday: "friday" }), "Last Friday of every month");
  assert.equal(formatRecurrence({ kind: "every", interval: 3, unit: "week" }), "Every 3 weeks");
});

const weekly: RecurrencePattern = { kind: "every", interval: 1, unit: "week" };
const schedule = (extra: Partial<Parameters<typeof expandSchedule>[0]> = {}) =>
  expandSchedule({
    idPrefix: "x",
    startsAt: "2027-03-01T10:00:00Z",
    endsAt: "2027-03-01T11:00:00Z",
    pattern: weekly,
    now: NOW,
    count: 6,
    limit: 12,
    ...extra,
  });

test("a cancelled date stays cancelled and an edit survives regeneration", () => {
  const changes = [
    { kind: "one" as const, date: "2027-03-15", details: { locationLabel: "Village hall" } },
  ];
  const first = schedule({ skip: ["2027-03-08"], changes });
  const again = schedule({ skip: ["2027-03-08"], changes });
  assert.deepEqual(days(first), ["2027-03-01", "2027-03-15", "2027-03-22", "2027-03-29", "2027-04-05"]);
  assert.deepEqual(first, again);
  const edited = first.find((o) => o.date === "2027-03-15");
  assert.equal(edited?.locationLabel, "Village hall");
  assert.equal(edited?.changed, true);
  assert.equal(first.find((o) => o.date === "2027-03-22")?.locationLabel, undefined);
});

test("one occurrence can move to another time without moving the schedule", () => {
  const out = schedule({
    changes: [
      { kind: "one", date: "2027-03-08", startsAt: "2027-03-08T14:00:00Z", endsAt: "2027-03-08T15:30:00Z" },
    ],
  });
  const moved = out.find((o) => o.date === "2027-03-08");
  assert.equal(moved?.startsAt, "2027-03-08T14:00:00.000Z");
  assert.equal(moved?.endsAt, "2027-03-08T15:30:00.000Z");
  assert.equal(out.find((o) => o.date === "2027-03-15")?.startsAt, "2027-03-15T10:00:00.000Z");
});

test("this and future changes the time from that date on, not before", () => {
  const out = schedule({
    changes: [{ kind: "future", from: "2027-03-15", startTime: "18:00", details: { highlights: "Evening session" } }],
  });
  assert.equal(out.find((o) => o.date === "2027-03-08")?.startsAt, "2027-03-08T10:00:00.000Z");
  const later = out.find((o) => o.date === "2027-03-22");
  assert.equal(later?.startsAt, "2027-03-22T18:00:00.000Z");
  assert.equal(later?.endsAt, "2027-03-22T19:00:00.000Z");
  assert.equal(later?.highlights, "Evening session");
});

test("extra dates are independent, sorted in and never duplicated", () => {
  const out = schedule({
    changes: [
      { kind: "add", id: "e1", startsAt: "2027-03-10T10:00:00Z", endsAt: "2027-03-10T11:00:00Z" },
      { kind: "add", id: "e2", startsAt: "2027-03-08T10:00:00Z", endsAt: "2027-03-08T11:00:00Z" },
    ],
  });
  assert.deepEqual(days(out).slice(0, 4), ["2027-03-01", "2027-03-08", "2027-03-10", "2027-03-15"]);
  assert.equal(out.filter((o) => o.startsAt.startsWith("2027-03-08")).length, 1, "no duplicate occurrence");
  assert.equal(out.find((o) => o.id === "e1")?.added, true);
});

test("past occurrences are kept when asked for", () => {
  const out = schedule({ now: new Date("2027-03-20T00:00:00Z"), includePast: true });
  assert.equal(out[0].date, "2027-03-01");
  assert.equal(schedule({ now: new Date("2027-03-20T00:00:00Z") })[0].date, "2027-03-22");
});

test("date changes from the form are validated and de-duplicated", () => {
  const ok = parseOccurrenceChanges([
    { kind: "one", date: "2027-03-08", details: { notes: "  Bring a mat  ", junk: 1 } },
    { kind: "one", date: "2027-03-08" },
    { kind: "future", from: "2027-04-01", startTime: "09:30", durationMinutes: 90 },
    { kind: "add", id: "e1", startsAt: "2027-05-01T10:00:00Z", endsAt: "2027-05-01T11:00:00Z" },
  ]);
  assert.ok(ok.ok);
  assert.equal(ok.ok && ok.changes.length, 3);
  assert.equal(parseOccurrenceChanges([{ kind: "one", date: "soon" }]).ok, false);
  assert.equal(parseOccurrenceChanges([{ kind: "future", from: "2027-04-01", startTime: "9am" }]).ok, false);
  assert.equal(parseOccurrenceChanges("x").ok, false);
});

test("a weekly series lists every date through its end date, not just the first dozen", async () => {
  const { expandSchedule } = await import("../src/lib/occurrence-overrides.ts");
  const out = expandSchedule({
    idPrefix: "preview",
    startsAt: "2026-12-05T10:00:00Z",
    endsAt: "2026-12-05T12:00:00Z",
    pattern: { kind: "every", interval: 1, unit: "week" },
    endsOn: "2027-12-31",
    count: null,
    skip: [],
    changes: [],
    limit: 500,
    now: new Date("2026-11-30T00:00:00Z"),
  });
  assert.equal(out[0].startsAt.slice(0, 10), "2026-12-05");
  assert.equal(out.at(-1)?.startsAt.slice(0, 10), "2027-12-25");
  assert.equal(out.length, 56);
});
