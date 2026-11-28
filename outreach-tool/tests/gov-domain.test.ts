import assert from "node:assert/strict";
import { test } from "node:test";
import { composeEmail } from "../src/lib/email-format.ts";
import { assertCampaignContent, usesPlaceholder } from "../src/lib/campaign-rules.ts";
import { govDomainBlocker } from "../src/lib/email-domain.ts";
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

test("{{gov_domain}} is filled with the domain after the @ of the recipient", () => {
  const email = composeEmail({
    campaign: "A", category: "government", subject: "Hi {{name}}", body: BODY,
    to: "Events@Leeds.GOV.uk", name: "Leeds City Council", ...urls,
  });
  assert.ok(email.text.includes("using your @leeds.gov.uk email"));
  assert.ok(email.html.includes("using your @leeds.gov.uk email"));
  assert.ok(!email.text.includes("{{"));
});

test("a free-mail or non-government recipient cannot be composed with {{gov_domain}}", () => {
  for (const to of ["info@gmail.com", "info@oaktrust.org"]) {
    assert.throws(
      () => composeEmail({ campaign: "A", category: "government", subject: "Hi", body: BODY, to, name: "X", ...urls }),
      /government email domain/,
    );
  }
  assert.match(govDomainBlocker("info@gmail.com") ?? "", /Free-mail address \(gmail\.com\)/);
  assert.match(govDomainBlocker("info@oaktrust.org") ?? "", /Not a government email domain \(oaktrust\.org\)/);
  assert.equal(govDomainBlocker("info@leeds.gov.uk"), null);
});

test("templates without {{gov_domain}} still reach free-mail recipients", () => {
  const email = composeEmail({ campaign: "A", category: "government", subject: "Hi", body: "Body {{name}}", to: "info@gmail.com", name: "X", ...urls });
  assert.ok(email.text.includes("Body X"));
});

test("preview without a recipient uses an example government domain", async () => {
  const p = await renderPreview({ campaign: "A", subject: "Hi", body: BODY });
  assert.ok(p.text.includes("@example.gov.uk"));
});

test("review excludes non-government recipients with a visible reason when the template uses {{gov_domain}}", async () => {
  const gov = await makeContact("government", "events@gvd-council.gov.uk");
  const free = await makeContact("government", "events.office@gmail.com");
  const other = await makeContact("government", "events@gvd-trust.org");
  const template = { subject: "Hi {{name}}", body: BODY };
  const preview = await previewRecipients("A", [gov, free, other], template);
  assert.deepEqual(preview.eligible.map((e) => e.id), [gov]);
  assert.equal(preview.excluded.length, 2);
  assert.ok(preview.excluded.some((x) => x.id === free && /Free-mail address \(gmail\.com\)/.test(x.reason)));
  assert.ok(preview.excluded.some((x) => x.id === other && /Not a government email domain/.test(x.reason)));

  const plain = await previewRecipients("A", [gov, free, other], { subject: "Hi", body: "Body" });
  assert.equal(plain.eligible.length, 3);
});

test("at send time a recipient who no longer has a government address is skipped with the reason", async () => {
  await resetQueue();
  const keep = await makeContact("government", "events@gvd-run.gov.uk", { name: "Run Council" });
  const changed = await makeContact("government", "events@gvd-changed.gov.uk", { name: "Changed Council" });
  const sent: { to: string; subject: string }[] = [];
  const config = fakeLive(sent);
  const run = await startRun({ campaign: "A", ids: [keep, changed], subject: "Hi {{name}}", body: BODY, requestOrigin: origin, config });
  assert.equal(run.total, 2);
  await sql("update contacts set contact = 'events.office@gmail.com' where id = $1", [changed]);
  for (let i = 0; i < 3; i++) {
    await openGate();
    await stepQueue({ config });
  }
  assert.deepEqual(sent.map((s) => s.to), ["events@gvd-run.gov.uk"]);
  const rows = await sql<{ state: string; detail: string }>("select state, detail from send_queue where contact_id = $1", [changed]);
  assert.equal(rows[0].state, "skipped");
  assert.match(rows[0].detail, /Free-mail address \(gmail\.com\)/);
});
