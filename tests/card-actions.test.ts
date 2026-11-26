import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (p: string) => readFileSync(p, "utf8");

test("activity and coupon cards both carry a heart and a share button", () => {
  for (const f of ["src/components/activity/ActivityCard.tsx", "src/components/coupon/CouponCard.tsx"]) {
    const text = read(f);
    assert.match(text, /<HeartButton[\s\S]*?variant="card"/, `${f}: heart missing`);
    assert.match(text, /Share(Button)?\b/, `${f}: share missing`);
  }
});

test("card hearts use the same keys as My schedule's saved items", () => {
  assert.match(read("src/components/activity/ActivityCard.tsx"), /favouriteKey=\{`activity:\$\{activity\.id\}`\}/);
  assert.match(read("src/components/coupon/CouponCard.tsx"), /favouriteKey=\{`coupon:\$\{coupon\.id\}`\}/);
  const schedule = read("src/lib/schedule.ts");
  assert.match(schedule, /`activity:\$\{activity\.id\}`/);
  assert.match(schedule, /`coupon:\$\{coupon\.id\}`/);
});

test("cards have no hide or report buttons", () => {
  for (const f of ["src/components/activity/ActivityCard.tsx", "src/components/coupon/CouponCard.tsx"]) {
    assert.doesNotMatch(read(f), /HideButton|ReportButton/, f);
  }
});

test("share buttons stop the click reaching the card", () => {
  assert.match(read("src/components/ui/ShareButton.tsx"), /preventDefault\(\);\s*e\.stopPropagation\(\)/);
  assert.match(read("src/components/ui/HeartButton.tsx"), /preventDefault\(\);\s*e\.stopPropagation\(\)/);
});

test("homepage Filter buttons each have a Post button to their right", () => {
  const home = read("src/components/home/HomeDiscovery.tsx");
  assert.match(home, /open-activity-filters[\s\S]*?Filter\s*<\/button>\s*<Link\s+href="\/activities\/new"/);
  assert.match(home, /open-coupon-filters[\s\S]*?Filter\s*<\/button>\s*<Link\s+href="\/coupons\/new"/);
});
