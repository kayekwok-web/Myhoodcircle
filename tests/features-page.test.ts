import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("the features page lists event co-management in order", () => {
  const page = readFileSync("src/app/features/page.tsx", "utf8");
  const header = readFileSync("src/components/layout/SiteHeader.tsx", "utf8");
  const points = [
    "The contact person starts as you",
    "hides that contact on the event page",
    "add another events contact person",
    "Invite to co-manage this event",
    "sends that person an email",
    "accept or ignore",
    "they can co-manage the event",
  ];
  let at = -1;
  for (const point of points) {
    const idx = page.indexOf(point);
    assert.ok(idx > at, `missing or out of order: ${point}`);
    at = idx;
  }
  assert.match(header, /href: "\/features", label: "Features"/);
  assert.equal(page.includes("zh-HK"), false);
  assert.equal(page.includes("coManageCantonese"), false);
});
