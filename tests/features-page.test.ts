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

  const cantonese = [
    "聯絡人預設係你，即係發佈活動嗰個人。右邊有個開關，可以喺活動頁面收埋呢個聯絡資料。",
    "你可以再加多一位活動聯絡人。",
    "每位活動聯絡人都有個「邀請共同管理此活動」掣。",
    "撳咗就會發一封電郵畀嗰個人。",
    "電郵可以揀接受或者唔理。接受咗就可以一齊管理呢個活動。",
  ];
  assert.match(page, /lang="zh-HK"/);
  at = page.indexOf("coManageCantonese");
  assert.ok(at > 0, "Cantonese section missing");
  for (const point of cantonese) {
    const idx = page.indexOf(point, at + 1);
    assert.ok(idx > at, `missing or out of order: ${point}`);
    at = idx;
  }
});
