import assert from "node:assert/strict";
import { test } from "node:test";
import { sql } from "../src/lib/db.ts";
import { DEFAULT_TEMPLATES } from "../src/lib/campaign-defaults.ts";
import { RuleError } from "../src/lib/campaign-rules.ts";
import { createCampaign, getCampaign, listCampaigns, MAX_CAMPAIGNS, updateCampaign } from "../src/lib/campaigns.ts";
import { previewRecipients, queueStatus, renderPreview, startRun, stepQueue } from "../src/lib/sending.ts";
import { getTemplate, saveTemplate } from "../src/lib/templates.ts";
import { fakeLive, makeContact, resetQueue } from "./helpers.ts";

const origin = "http://127.0.0.1:43200";
const couponBody = "Post events and get two months free.";

async function resetCampaigns() {
  await sql("delete from campaign_templates where campaign not in ('A', 'B')");
  await sql("delete from campaigns where key not in ('A', 'B')");
}

test("the two original campaigns are seeded with their target groups", async () => {
  const all = await listCampaigns();
  assert.deepEqual(
    all.slice(0, 2).map((c) => [c.key, c.category]),
    [["A", "government"], ["B", "organisation"]],
  );
  assert.ok(all[0].name && all[0].description);
});

test("a new campaign gets the next letter and starting wording for its target group", async () => {
  await resetCampaigns();
  const created = await createCampaign({ name: "  Libraries  and   museums ", description: "Local venues", category: "government" });
  assert.equal(created.key, "C");
  assert.equal(created.name, "Libraries and museums");
  assert.equal(created.category, "government");
  const template = await getTemplate("C");
  assert.equal(template.subject, DEFAULT_TEMPLATES.A.subject);
  assert.equal(template.saved, false);

  const org = await createCampaign({ name: "Sports clubs", category: "organisation" });
  assert.equal(org.key, "D");
  assert.equal((await getTemplate("D")).subject, DEFAULT_TEMPLATES.B.subject);
  assert.deepEqual((await listCampaigns()).map((c) => c.key), ["A", "B", "C", "D"]);
});

test("name, description and target group are validated", async () => {
  await resetCampaigns();
  await assert.rejects(() => createCampaign({ name: "   ", category: "government" }), RuleError);
  await assert.rejects(() => createCampaign({ name: "x".repeat(81), category: "government" }), /too long/);
  await assert.rejects(() => createCampaign({ name: "Fine", description: "y".repeat(401), category: "government" }), /too long/);
  await assert.rejects(() => createCampaign({ name: "Fine", category: "social" }), /who this campaign is for/);
  await assert.rejects(() => createCampaign({ name: "government DEPARTMENTS", category: "government" }), /already has that name/);
  await assert.rejects(() => updateCampaign("B", { name: "Government departments", category: "organisation" }), /already has that name/);
  await assert.rejects(() => getCampaign("Z"), /Unknown campaign/);
  await assert.rejects(() => updateCampaign("Z", { name: "Nope", category: "government" }), /Unknown campaign/);
});

test("name and description can be edited, and the campaign keeps its key", async () => {
  await resetCampaigns();
  const created = await createCampaign({ name: "Schools", category: "government" });
  const updated = await updateCampaign(created.key, { name: "State schools", description: "Primary and secondary", category: "government" });
  assert.equal(updated.key, created.key);
  assert.equal(updated.name, "State schools");
  assert.equal((await getCampaign(created.key)).description, "Primary and secondary");
  const same = await updateCampaign(created.key, { name: "State schools", description: "", category: "government" });
  assert.equal(same.description, "");
});

test("at most 26 campaigns can exist", async () => {
  await resetCampaigns();
  for (let i = 3; i <= MAX_CAMPAIGNS; i++) await createCampaign({ name: `Group ${i}`, category: "organisation" });
  assert.equal((await listCampaigns()).length, MAX_CAMPAIGNS);
  await assert.rejects(() => createCampaign({ name: "One too many", category: "organisation" }), /up to 26/);
  await resetCampaigns();
});

test("a new campaign only reaches contacts in its target group, and sends with its own wording", async () => {
  await resetCampaigns();
  await resetQueue();
  const c = await createCampaign({ name: "Councils", category: "government" });
  const gov = await makeContact("government", "hello@new-campaign.gov.uk");
  const org = await makeContact("organisation", "hello@new-campaign.org.uk", { corporate: true });
  const preview = await previewRecipients(c.key, [gov, org]);
  assert.deepEqual(preview.eligible.map((e) => e.id), [gov]);
  assert.equal(preview.excluded.length, 1);

  const sent: { to: string; subject: string }[] = [];
  const config = fakeLive(sent);
  const started = await startRun({ campaign: c.key, ids: [gov], subject: "Councils hello", body: "Body", requestOrigin: origin, config });
  assert.equal(started.total, 1);
  await stepQueue({ config });
  assert.deepEqual(sent.map((s) => s.subject), ["Councils hello"]);
  const status = await queueStatus({ config });
  assert.equal(status.runs[0].campaign, c.key);
  assert.equal(status.runs[0].campaignName, "Councils");
  const logged = await sql<{ campaign: string }>("select campaign from send_log");
  assert.deepEqual(logged.map((r) => r.campaign), [c.key]);
});

test("the coupon ban follows the target group, not the letter", async () => {
  await resetCampaigns();
  const gov = await createCampaign({ name: "Gov two", category: "government" });
  const org = await createCampaign({ name: "Org two", category: "organisation" });
  await assert.rejects(() => saveTemplate(gov.key, "Subject", couponBody), RuleError);
  await saveTemplate(org.key, "Subject", couponBody);
  await assert.rejects(() => startRun({ campaign: gov.key, ids: [], subject: "S", body: couponBody, requestOrigin: origin }), RuleError);
  const preview = await renderPreview({ campaign: org.key, subject: "Subject", body: couponBody });
  assert.match(preview.text, /two months free/);
  await assert.rejects(() => renderPreview({ campaign: gov.key, subject: "Subject", body: couponBody }), RuleError);
});

test("changing the target group is refused while emails are queued, or if saved wording breaks the new group's rules", async () => {
  await resetCampaigns();
  await resetQueue();
  const c = await createCampaign({ name: "Switchable", category: "organisation" });
  await saveTemplate(c.key, "Subject", couponBody);
  await assert.rejects(() => updateCampaign(c.key, { name: "Switchable", category: "government" }), RuleError);
  assert.equal((await getCampaign(c.key)).category, "organisation");

  const id = await makeContact("organisation", "hello@switch.org.uk", { corporate: true });
  await startRun({ campaign: c.key, ids: [id], subject: "S", body: "Body", requestOrigin: origin, config: fakeLive([]) });
  await sql("delete from campaign_templates where campaign = $1", [c.key]);
  await assert.rejects(() => updateCampaign(c.key, { name: "Switchable", category: "government" }), /waiting in the send queue/);

  await resetQueue();
  const switched = await updateCampaign(c.key, { name: "Switchable", category: "government" });
  assert.equal(switched.category, "government");
});
