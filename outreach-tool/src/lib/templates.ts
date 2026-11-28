import { sql } from "./db.ts";
import { defaultTemplateFor } from "./campaign-defaults.ts";
import { getCampaign } from "./campaigns.ts";
import { assertCampaignContent } from "./campaign-rules.ts";
import type { CampaignKey, Category } from "./constants.ts";

export type Template = { subject: string; body: string; saved: boolean };

/** Point 1. Kept in the template. */
export const HOW_IT_WORKS_REGISTER =
  "Register with a personal email address, about 2 minutes. Individual people can also post events.";

/** Point 2. Hideable: leave it out of the saved body and it is not added back. */
export const HOW_IT_WORKS_ADD_ORGANISATION =
  "Then add your organisation using your work email address, at your {{gov_domain}}. Your domain is shown as your organization, and the personal part of your email can be hidden.";

/** Point 3. Always shown on a government email, even when point 2 is left out. */
export const HOW_IT_WORKS_GOVERNMENT =
  "As a government body, you'll hear about new features first, giving you more time to prepare.";

export function howItWorksText(includeAddOrganisation = true): string {
  const points = [HOW_IT_WORKS_REGISTER];
  if (includeAddOrganisation) points.push(HOW_IT_WORKS_ADD_ORGANISATION);
  points.push(HOW_IT_WORKS_GOVERNMENT);
  return ["How it works:", ...points.map((line, index) => `${index + 1}. ${line}`)].join("\n");
}

export function withAlwaysShownGovernmentLine(category: Category, body: string): string {
  if (category !== "government" || body.includes(HOW_IT_WORKS_GOVERNMENT)) return body;
  return `${body.trim()}\n\n${HOW_IT_WORKS_GOVERNMENT}`.trim();
}

export async function getTemplate(campaign: CampaignKey): Promise<Template> {
  const { category } = await getCampaign(campaign);
  const rows = await sql<{ subject: string; body: string }>(
    "select subject, body from campaign_templates where campaign = $1",
    [campaign],
  );
  if (rows[0]) return { ...rows[0], saved: true };
  const base = defaultTemplateFor(category);
  if (category === "government" && !base.body.includes(HOW_IT_WORKS_REGISTER)) {
    return { subject: base.subject, body: `${base.body.trim()}\n\n${howItWorksText(true)}`, saved: false };
  }
  return { ...base, saved: false };
}

export async function saveTemplate(campaign: CampaignKey, subject: string, body: string): Promise<void> {
  const { category } = await getCampaign(campaign);
  assertCampaignContent(category, subject, body);
  await sql(
    `insert into campaign_templates (campaign, subject, body) values ($1, $2, $3)
     on conflict (campaign) do update set subject = excluded.subject, body = excluded.body, updated_at = now()`,
    [campaign, subject.trim(), body.replace(/\r\n/g, "\n").trim()],
  );
}

export async function resetTemplate(campaign: CampaignKey): Promise<void> {
  await getCampaign(campaign);
  await sql("delete from campaign_templates where campaign = $1", [campaign]);
}
