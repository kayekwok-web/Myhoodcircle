import assert from "node:assert/strict";
import { test } from "node:test";
import { assertCampaignContent, containsCouponOffer, RuleError } from "../src/lib/campaign-rules.ts";
import { DEFAULT_TEMPLATES } from "../src/lib/campaign-defaults.ts";
import { composeEmail } from "../src/lib/email-format.ts";
import { saveTemplate } from "../src/lib/templates.ts";
import "./helpers.ts";

const urls = { unsubscribeUrl: "https://t.example/unsubscribe/x.y", oneClickUrl: "https://t.example/api/unsubscribe/x.y" };

test("default Campaign A has no coupon offer; default Campaign B does", () => {
  assert.equal(containsCouponOffer(DEFAULT_TEMPLATES.A.subject + DEFAULT_TEMPLATES.A.body), false);
  assert.equal(containsCouponOffer(DEFAULT_TEMPLATES.B.body), true);
  assert.doesNotThrow(() => assertCampaignContent("government", DEFAULT_TEMPLATES.A.subject, DEFAULT_TEMPLATES.A.body));
  assert.doesNotThrow(() => assertCampaignContent("organisation", DEFAULT_TEMPLATES.B.subject, DEFAULT_TEMPLATES.B.body));
});

test("government campaign refuses coupon wording in every spelling", () => {
  for (const text of [
    "You can post a coupon",
    "Coupons are free",
    "Get a VOUCHER",
    "Two months free",
    "2 months free for you",
    "free for the first two months",
    "a two-month free trial",
  ]) {
    assert.throws(() => assertCampaignContent("government", "Subject", text), RuleError, text);
    assert.throws(() => assertCampaignContent("government", text, "Body"), RuleError, text);
  }
});

test("the compose step used for sending also refuses the coupon offer for government", () => {
  assert.throws(
    () => composeEmail({ campaign: "A", category: "government", subject: "Hi", body: "Post a coupon with us", to: "a@b.org", name: "X", ...urls }),
    /coupon offer is for private organisations/,
  );
});

test("a government template with a coupon cannot be saved", async () => {
  await assert.rejects(() => saveTemplate("A", "Hello", "Try our coupon scheme"), RuleError);
  await assert.doesNotReject(() => saveTemplate("B", "Hello", "Try our coupon scheme"));
});
