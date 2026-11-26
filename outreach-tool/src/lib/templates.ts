import { sql } from "./db.ts";
import { DEFAULT_TEMPLATES } from "./campaign-defaults.ts";
import { assertCampaignContent } from "./campaign-rules.ts";
import type { CampaignKey } from "./constants.ts";

export type Template = { subject: string; body: string; saved: boolean };

export async function getTemplate(campaign: CampaignKey): Promise<Template> {
  const rows = await sql<{ subject: string; body: string }>(
    "select subject, body from campaign_templates where campaign = $1",
    [campaign],
  );
  if (rows[0]) return { ...rows[0], saved: true };
  return { ...DEFAULT_TEMPLATES[campaign], saved: false };
}

export async function saveTemplate(campaign: CampaignKey, subject: string, body: string): Promise<void> {
  assertCampaignContent(campaign, subject, body);
  await sql(
    `insert into campaign_templates (campaign, subject, body) values ($1, $2, $3)
     on conflict (campaign) do update set subject = excluded.subject, body = excluded.body, updated_at = now()`,
    [campaign, subject.trim(), body.replace(/\r\n/g, "\n").trim()],
  );
}

export async function resetTemplate(campaign: CampaignKey): Promise<void> {
  await sql("delete from campaign_templates where campaign = $1", [campaign]);
}
