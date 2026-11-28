import assert from "node:assert/strict";
import { test } from "node:test";
import { assertCampaignContent, RuleError, unknownPlaceholders } from "../src/lib/campaign-rules.ts";
import { SENDER_NAME } from "../src/lib/constants.ts";
import { composeEmail, fillPlaceholders } from "../src/lib/email-format.ts";

const urls = {
  unsubscribeUrl: "https://tool.example/unsubscribe/abc.def",
  oneClickUrl: "https://tool.example/api/unsubscribe/abc.def",
};

test("{{org_name}} is accepted and means the same as {{name}}", () => {
  assert.deepEqual(unknownPlaceholders("{{name}} {{org_name}} {{ ORG_NAME }}"), []);
  assert.doesNotThrow(() => assertCampaignContent("organisation", "Free listing for {{org_name}}", "Hi {{org_name}} and {{name}}"));
  const email = composeEmail({
    campaign: "B", category: "organisation", subject: "Free listing for {{org_name}}",
    body: "I saw that {{org_name}} has events; hello {{name}}.", to: "info@oaktrust.org", name: "Oak Trust", ...urls,
  });
  assert.equal(email.subject, "Free listing for Oak Trust");
  assert.ok(email.text.includes("I saw that Oak Trust has events; hello Oak Trust."));
});

test("the sender display name is Alex Smith and fills {{sender_name}}", () => {
  assert.equal(SENDER_NAME, "Alex Smith");
  const email = composeEmail({
    campaign: "B", category: "organisation", subject: "Hi", body: "Thanks,\n{{sender_name}}, My Hood Circle",
    to: "info@oaktrust.org", name: "Oak Trust", ...urls,
  });
  assert.ok(email.text.includes("Alex Smith, My Hood Circle"));
  assert.ok(email.html.includes("Alex Smith, My Hood Circle"));
});

test("placeholders still to be built are refused with a clear message", () => {
  for (const p of ["{{season_line}}", "{{upcoming_events}}", "{{legal_name}}", "{{postal_address}}"]) {
    assert.throws(() => assertCampaignContent("organisation", "Hi", `Body ${p}`), (e) => e instanceof RuleError && e.message.includes(p));
  }
});

test("fillPlaceholders leaves unknown placeholders untouched", () => {
  assert.equal(fillPlaceholders("{{name}} {{other}}", { name: "A", org_name: "A", sender_name: "S" }), "A {{other}}");
});
