import assert from "node:assert/strict";
import test from "node:test";
import {
  SEND_ACCESS_VALUES,
  isSendAccess,
  matchesSendChoices,
  sendBadgeLabel,
} from "../src/lib/send-access.ts";
import { activityRow, couponRow, matchesFilters } from "../src/lib/schedule.ts";
import type { Activity, Coupon } from "../src/lib/types.ts";

test("only none, welcome and only are valid", () => {
  assert.deepEqual([...SEND_ACCESS_VALUES], ["none", "welcome", "only"]);
  assert.equal(isSendAccess("welcome"), true);
  assert.equal(isSendAccess("sen"), false);
  assert.equal(isSendAccess(undefined), false);
});

test("badges: none shows nothing", () => {
  assert.equal(sendBadgeLabel("none"), null);
  assert.equal(sendBadgeLabel(undefined), null);
  assert.equal(sendBadgeLabel("welcome"), "SEND welcome");
  assert.equal(sendBadgeLabel("only"), "SEND only");
});

test("filter choices are independent; welcome is strictly welcome", () => {
  assert.equal(matchesSendChoices("none", []), true);
  assert.equal(matchesSendChoices("only", ["only"]), true);
  assert.equal(matchesSendChoices("welcome", ["only"]), false);
  assert.equal(matchesSendChoices("welcome", ["welcome"]), true);
  assert.equal(matchesSendChoices("only", ["welcome"]), false);
  assert.equal(matchesSendChoices("none", ["only", "welcome"]), false);
  assert.equal(matchesSendChoices("only", ["only", "welcome"]), true);
  assert.equal(matchesSendChoices("welcome", ["only", "welcome"]), true);
  assert.equal(matchesSendChoices(undefined, ["welcome"]), false);
});

const act = (id: string, sendAccess?: Activity["sendAccess"]) =>
  ({
    id, slug: id, name: id, organisationName: "o", description: "", keywords: [],
    places: [], occurrences: [], published: true, sendAccess,
  }) as unknown as Activity;

test("My schedule SEND filter applies to activities only", () => {
  const today = "2026-11-26";
  const rows = [
    activityRow(act("a-only", "only"), "own", today),
    activityRow(act("a-welcome", "welcome"), "own", today),
    activityRow(act("a-none", "none"), "own", today),
    couponRow({ id: "c1", slug: "c1", title: "t", merchantName: "m", offer: "o" } as unknown as Coupon, "own"),
  ];
  const f = (send: Array<"only" | "welcome">) =>
    rows
      .filter((r) => matchesFilters(r, { kind: "all", ownership: "all", query: "", send }))
      .map((r) => r.id);
  assert.deepEqual(f([]), ["a-only", "a-welcome", "a-none", "c1"]);
  assert.deepEqual(f(["only"]), ["a-only"]);
  assert.deepEqual(f(["welcome"]), ["a-welcome"]);
  assert.deepEqual(f(["only", "welcome"]), ["a-only", "a-welcome"]);
});
