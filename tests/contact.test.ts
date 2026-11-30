import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { CONTACT_ADDRESSES, GENERAL_EMAIL } from "../src/lib/contact.ts";

test("footer shows support, organisers, coupons and hello only", () => {
  assert.deepEqual(
    CONTACT_ADDRESSES.map((c) => c.email),
    [
      "support@myhoodcircle.com",
      "organisers@myhoodcircle.com",
      "coupons@myhoodcircle.com",
    ],
  );
  assert.equal(GENERAL_EMAIL, "hello@myhoodcircle.com");
  const files = [
    "src/lib/contact.ts",
    "src/components/layout/SiteFooter.tsx",
    "src/components/layout/AppShell.tsx",
  ];
  for (const f of files) {
    assert.doesNotMatch(readFileSync(f, "utf8"), /privacy@|report@|reports@|legal@/i, f);
  }
  assert.match(readFileSync("src/components/layout/AppShell.tsx", "utf8"), /<SiteFooter \/>/);
  const footer = readFileSync("src/components/layout/SiteFooter.tsx", "utf8");
  assert.match(footer, /href="\/terms"/);
  assert.match(footer, /href="\/privacy"/);
  assert.match(footer, /href="\/cookies"/);
});
