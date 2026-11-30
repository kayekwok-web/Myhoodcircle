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
  assert.equal(header.includes('label: "Features"'), false);
  const schedule = header.indexOf('label: "My schedule"');
  const saved = header.indexOf('label: "My saved"');
  assert.ok(schedule >= 0 && saved > schedule, "My saved sits to the right of My schedule");
  assert.equal(page.includes("zh-HK"), false);
  assert.equal(page.includes("coManageCantonese"), false);
});

test("how it works point 2 explains email visibility for government and other posters", () => {
  const page = readFileSync("src/app/features/page.tsx", "utf8");
  const points = [
    "Register with a personal email address",
    "If you use a .gov.uk email address, the part before the @ is always hidden",
    "no option to show it",
    "the domain after the @ shows the post comes from a real government person",
    "Other organisations and individuals can hide or show their email address",
    "shown by default, but you can hide it",
    "freelancer on Gmail",
    "As a government body",
  ];
  let at = -1;
  for (const point of points) {
    const idx = page.indexOf(point);
    assert.ok(idx > at, `missing or out of order: ${point}`);
    at = idx;
  }
});
