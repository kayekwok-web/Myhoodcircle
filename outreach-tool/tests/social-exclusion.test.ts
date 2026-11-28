import assert from "node:assert/strict";
import { test } from "node:test";
import { evaluateEligibility } from "../src/lib/campaign-rules.ts";
import { composeEmail } from "../src/lib/email-format.ts";
import { getMailConfig } from "../src/lib/mail-provider.ts";
import { deliver, previewRecipients, startRun } from "../src/lib/sending.ts";
import { makeContact } from "./helpers.ts";

const urls = { unsubscribeUrl: "https://t.example/unsubscribe/x.y", oneClickUrl: "https://t.example/api/unsubscribe/x.y" };

test("social media contacts are never eligible for any campaign", () => {
  for (const campaign of ["government", "organisation"] as const) {
    const verdict = evaluateEligibility({ category: "social", contact: "someone@example.org", status: "new", corporate_confirmed: true }, campaign, false);
    assert.equal(verdict.ok, false);
  }
});

test("compose and deliver refuse social media recipients even if called directly", async () => {
  assert.throws(() => composeEmail({ campaign: "B", category: "social", subject: "Hi", body: "Body", to: "a@b.org", name: "X", ...urls }), /never emailed/);
  const prepared = composeEmail({ campaign: "B", category: "organisation", subject: "Hi", body: "Body", to: "a@b.org", name: "X", ...urls });
  const outcome = await deliver({ ...prepared, category: "social" }, { kind: "campaign", runId: null, contactId: null, config: getMailConfig() });
  assert.equal(outcome.result, "blocked");
});

test("server-side selection drops social media contacts and refuses an all-social run", async () => {
  const social = await makeContact("social", "Facebook: @localgroup", { name: "Local Group" });
  const gov = await makeContact("government", "events@council.gov.uk", { name: "Council" });
  const preview = await previewRecipients("A", [social, gov]);
  assert.deepEqual(preview.eligible.map((e) => e.id), [gov]);
  assert.match(preview.excluded[0].reason, /never emailed/);
  await assert.rejects(() => startRun({ campaign: "A", ids: [social], subject: "Hi", body: "Body", requestOrigin: "http://127.0.0.1" }), /None of the selected/);
  await assert.rejects(() => startRun({ campaign: "B", ids: [social], subject: "Hi", body: "Body", requestOrigin: "http://127.0.0.1" }), /None of the selected/);
});
