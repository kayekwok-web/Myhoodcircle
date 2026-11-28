import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "../src/lib/db.ts";
import { importContacts } from "../src/lib/contact-import.ts";
import { createCampaign } from "../src/lib/campaigns.ts";
import { insertContact } from "../src/lib/contacts.ts";
import { setCorporateConfirmed } from "../src/lib/contacts.ts";
import { previewRecipients, renderPreview, startRun, stepQueue } from "../src/lib/sending.ts";
import { fakeLive, openGate, resetQueue } from "./helpers.ts";

const origin = "http://127.0.0.1:43200";

test("uploaded rows become ordinary contacts with incorporation detected", async () => {
  const r = await importContacts([
    { name: "Hackney Council", contact: "Events@Hackney.gov.uk", category: "government", source_url: "https://hackney.gov.uk" },
    { name: "Oak Trust Ltd", contact: "hi@oaktrust.org", category: "organisation", event_description: "Fair on 4 July" },
  ]);
  assert.equal(r.created, 2);
  assert.equal(r.ids.length, 2);
  assert.deepEqual(r.rejected, []);
  const rows = await sql<{ contact: string; category: string; incorporation_status: string; event_description: string }>(
    "select contact, category, incorporation_status, event_description from contacts where id = any($1::bigint[]) order by id",
    [r.ids],
  );
  assert.equal(rows[0].contact, "events@hackney.gov.uk");
  assert.equal(rows[0].incorporation_status, "incorporated");
  assert.equal(rows[1].event_description, "Fair on 4 July");
});

test("the same validation as the manual form applies, and social rows are refused", async () => {
  const r = await importContacts([
    { name: "", contact: "a@b.org", category: "government" },
    { name: "Bad Mail", contact: "not-an-email", category: "government" },
    { name: "No Mail", contact: "", category: "organisation" },
    { name: "Bad Link", contact: "x@y.org", category: "government", source_url: "javascript:alert(1)" },
    { name: "Social", contact: "someone@x.org", category: "social" },
    { name: "Unknown", contact: "u@x.org", category: "widgets" },
    { name: "Fine", contact: "fine@import.gov.uk", category: "government" },
  ]);
  assert.equal(r.created, 1);
  assert.equal(r.rejected.length, 6);
  assert.match(r.rejected[0].reason, /required/);
  assert.match(r.rejected[1].reason, /valid email/);
  assert.match(r.rejected[2].reason, /email address is required/);
  assert.match(r.rejected[3].reason, /public http/);
  assert.match(r.rejected[4].reason, /Only government department and private organisation/);
});

test("duplicates follow the manual rule: nothing changes, and the stored contact is still selectable", async () => {
  const first = await insertContact({
    category: "government",
    name: "Original Name",
    contact: "dupe@import.gov.uk",
    source_url: "",
    event_description: "",
    notes: "kept",
  });
  assert.ok(first);
  const r = await importContacts([
    { name: "Different Name", contact: "DUPE@import.gov.uk", category: "government", notes: "changed" },
    { name: "Different Again", contact: "dupe@import.gov.uk", category: "government" },
  ]);
  assert.equal(r.created, 0);
  assert.equal(r.existing, 2);
  assert.deepEqual(r.ids, [first.id]);
  const stored = await sql<{ name: string; notes: string }>("select name, notes from contacts where id = $1", [first.id]);
  assert.deepEqual(stored[0], { name: "Original Name", notes: "kept" });
});

test("no more than 500 rows are accepted at once", async () => {
  const rows = Array.from({ length: 501 }, (_, i) => ({ name: `n${i}`, contact: `n${i}@big.gov.uk`, category: "government" }));
  await assert.rejects(() => importContacts(rows), /at most 500/);
});

test("filtered sets go to their own campaigns through the normal review and queue", async () => {
  await resetQueue();
  await sql("delete from campaign_templates where campaign not in ('A', 'B')");
  await sql("delete from campaigns where key not in ('A', 'B')");
  const libraries = await createCampaign({ name: "Libraries", category: "government" });
  const gov = await importContacts([{ name: "Leeds Library Service", contact: "lib@queue-upload.gov.uk", category: "government" }]);
  const org = await importContacts([{ name: "Oak Trust", contact: "oak@queue-upload.org.uk", category: "organisation" }]);

  const wrongGroup = await previewRecipients(libraries.key, [...gov.ids, ...org.ids]);
  assert.deepEqual(wrongGroup.eligible.map((e) => e.id), gov.ids);
  assert.match(wrongGroup.excluded[0].reason, /category/i);

  const unconfirmed = await previewRecipients("B", org.ids);
  assert.equal(unconfirmed.eligible.length, 0);
  await setCorporateConfirmed(org.ids[0], true);
  assert.deepEqual((await previewRecipients("B", org.ids)).eligible.map((e) => e.id), org.ids);

  const sent: { to: string; subject: string }[] = [];
  const config = fakeLive(sent);
  await startRun({ campaign: libraries.key, ids: gov.ids, subject: "Hello {{name}}", body: "Hi {{name}}", requestOrigin: origin, config });
  await startRun({ campaign: "B", ids: org.ids, subject: "Org {{name}}", body: "Body", requestOrigin: origin, config });
  for (let i = 0; i < 2; i++) {
    await openGate();
    await stepQueue({ config });
  }
  assert.deepEqual(sent.map((s) => s.to).sort(), ["lib@queue-upload.gov.uk", "oak@queue-upload.org.uk"]);
  const logged = await sql<{ campaign: string }>("select campaign from send_log order by id");
  assert.deepEqual(logged.map((l) => l.campaign).sort(), [libraries.key, "B"].sort());
});

test("the review shows the email with the recipient's own fields filled in", async () => {
  const p = await renderPreview({
    campaign: "A",
    subject: "For {{name}}",
    body: "Dear {{name}}, hello.",
    name: "Hackney Council",
    to: "events@hackney.gov.uk",
  });
  assert.match(p.subject, /For Hackney Council/);
  assert.match(p.text, /Dear Hackney Council/);
  assert.equal(p.to, "events@hackney.gov.uk");
});
