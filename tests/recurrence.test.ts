import assert from "node:assert/strict";
import { test } from "node:test";
import {
  expandOccurrences,
  normaliseWeekdays,
  resolveRepeatInput,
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
  assert.ok(byCount.ok && byCount.count === 5 && byCount.endsOn === null);
  const bad = resolveRepeatInput({ repeat: "daily", repeatCount: 0, startsAt: "2027-03-01T10:00:00Z" });
  assert.equal(bad.ok, false);
  const until = resolveRepeatInput({ repeat: "daily", repeatUntil: "2030-01-01", startsAt: "2027-03-01T10:00:00Z" });
  assert.ok(until.ok && until.endsOn === "2030-01-01", "no two-year limit");
});

test("weekday lists are cleaned up", () => {
  assert.deepEqual(normaliseWeekdays([7, 1, 1, 9, 0, "x"]), [1, 7]);
});
