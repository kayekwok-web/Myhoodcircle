import assert from "node:assert/strict";
import { test } from "node:test";
import { composeEmail } from "../src/lib/email-format.ts";
import { assertCampaignContent, usesPlaceholder } from "../src/lib/campaign-rules.ts";
import { sql } from "../src/lib/db.ts";
import { previewRecipients, renderPreview, startRun, stepQueue } from "../src/lib/sending.ts";
import { fakeLive, makeContact, openGate, resetQueue } from "./helpers.ts";

const urls = {
  unsubscribeUrl: "https://tool.example/unsubscribe/abc.def",
  oneClickUrl: "https://tool.example/api/unsubscribe/abc.def",
};
const BODY = "Hello {{name}}.\n\nRegister, then add your organisation using your @{{gov_domain}} email.";
const origin = "http://127.0.0.1";

test("{{gov_domain}} is an accepted placeholder and detected", () => {
  assert.doesNotThrow(() => assertCampaignContent("government", "Hi {{name}}", BODY));
  assert.ok(usesPlaceholder(BODY, "gov_domain"));
  assert.ok(usesPlaceholder("x {{ GOV_DOMAIN }}", "gov_domain"));
  assert.ok(!usesPlaceholder("Hello {{name}}", "gov_domain"));
});

test("{{gov_domain}} is filled with the domain after the @ of any valid recipient", () => {
  for (const [to, domain] of [
    ["Events@Leeds.GOV.uk", "leeds.gov.uk"],
    ["info@gmail.com", "gmail.com"],
    ["info@oaktrust.org", "oaktrust.org"],
    ["hello@myhoodcircle.com", "myhoodcircle.com"],
  ]) {
    const email = composeEmail({
      campaign: "A", category: "government", subject: "Hi {{name}}", body: BODY,
      to, name: "Example", ...urls,
    });
    assert.ok(email.text.includes(`using your @${domain} email`), `expected @${domain} in text`);
    assert.ok(email.html.includes(`using your @${domain} email`), `expected @${domain} in html`);
    assert.ok(!email.text.includes("{{"));
  }
});

test("an invalid email address cannot be composed with {{gov_domain}}", () => {
  assert.throws(
    () => composeEmail({ campaign: "A", category: "government", subject: "Hi", body: BODY, to: "not-an-email", name: "X", ...urls }),
    /No valid email address/,
  );
});

test("templates without {{gov_domain}} still reach free-mail recipients", () => {
  const email = composeEmail({ campaign: "A", category: "government", subject: "Hi", body: "Body {{name}}", to: "info@gmail.com", name: "X", ...urls });
  assert.ok(email.text.includes("Body X"));
});

test("preview without a recipient uses an example government domain", async () => {
  const p = await renderPreview({ campaign: "A", subject: "Hi", body: BODY });
  assert.ok(p.text.includes("@example.gov.uk"));
});

test("review accepts any valid email domain when the template uses {{gov_domain}}", async () => {
  const gov = await makeContact("government", "events@gvd-council.gov.uk");
  const free = await makeContact("government", "events.office@gmail.com");
  const other = await makeContact("government", "events@gvd-trust.org");
  const template = { subject: "Hi {{name}}", body: BODY };
  const preview = await previewRecipients("A", [gov, free, other], template);
  assert.deepEqual(preview.eligible.map((e) => e.id).sort((a, b) => a - b), [gov, free, other].sort((a, b) => a - b));
  assert.equal(preview.excluded.length, 0);
});

test("at send time non-government email domains are sent with their own domain filled in", async () => {
  await resetQueue();
  const gov = await makeContact("government", "events@gvd-run.gov.uk", { name: "Run Council" });
  const other = await makeContact("government", "individual.run@gmail.com", { name: "Individual Contact" });
  const sent: { to: string; subject: string; text: string }[] = [];
  const config = {
    ...fakeLive([]),
    provider: {
      name: "fake",
      async send(email: { to: string; subject: string; text: string }) {
        sent.push({ to: email.to, subject: email.subject, text: email.text });
        return { id: `fake-${sent.length}` };
      },
    },
  };
  const run = await startRun({ campaign: "A", ids: [gov, other], subject: "Hi {{name}}", body: BODY, requestOrigin: origin, config });
  assert.equal(run.total, 2);
  for (let i = 0; i < 3; i++) {
    await openGate();
    await stepQueue({ config });
  }
  assert.deepEqual(sent.map((s) => s.to).sort(), ["events@gvd-run.gov.uk", "individual.run@gmail.com"]);
  const individual = sent.find((s) => s.to === "individual.run@gmail.com");
  assert.ok(individual?.text.includes("@gmail.com"));
  const rows = await sql<{ state: string }>("select state from send_queue where contact_id = $1", [other]);
  assert.equal(rows[0].state, "sent");
});
