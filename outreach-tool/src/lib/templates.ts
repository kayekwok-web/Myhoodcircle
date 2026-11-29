import { sql } from "./db.ts";
import { defaultTemplateFor } from "./campaign-defaults.ts";
import { getCampaign } from "./campaigns.ts";
import { assertCampaignContent } from "./campaign-rules.ts";
import type { CampaignKey, Category } from "./constants.ts";

export type Template = { subject: string; body: string; saved: boolean };

/** Point 1. Kept in the template. */
export const HOW_IT_WORKS_REGISTER =
  "Register with a personal email address. Anyone is welcome to post events as well.";

/** Point 2. Hideable: leave it out of the saved body and it is not added back. */
export const HOW_IT_WORKS_ADD_ORGANISATION =
  "Then add your organisation using your work email address at your government domain. Your domain (@{{gov_domain}}) shows after your organisation name, meaning your email is verified.";

/** Point 3. Always shown on a government email, even when point 2 is left out. */
export const HOW_IT_WORKS_GOVERNMENT =
  "As a government body, you'll hear about new features first, giving you more time to prepare.";

export function howItWorksText(includeAddOrganisation = true): string {
  const points = [HOW_IT_WORKS_REGISTER];
  if (includeAddOrganisation) points.push(HOW_IT_WORKS_ADD_ORGANISATION);
  points.push(HOW_IT_WORKS_GOVERNMENT);
  return ["How it works:", ...points.map((line, index) => `${index + 1}. ${line}`)].join("\n");
}

/**
 * Brings older saved bodies up to the agreed wording: earlier drafts of point 1
 * and the mistyped test inbox domain stay in saved templates otherwise.
 */
export function withHoodCircleName(text: string): string {
  return text
    .replace(/\bmy[ \t]+homes?[ \t]*circle\b/gi, "My Hood Circle")
    .replace(/\bhomes?[ \t]+circle\b/gi, "Hood Circle")
    .replace(/(my)?homes?c?ircle/gi, (_m, my: string | undefined) => (my ? "myhoodcircle" : "hoodcircle"));
}

export function withAgreedWording(body: string): string {
  let out = withHoodCircleName(body)
    .replace(/^([ \t]*(?:\d+[.)]|[-*•])?[ \t]*)Register with a person(?:al)? email address\b.*$/gim, `$1${HOW_IT_WORKS_REGISTER}`);
  out = out.replace(
    /^([ \t]*(?:\d+[.)]|[-*•])?[ \t]*)Then add your organi[sz]ation using your work email address\b[^\n]*\{\{\s*gov_domain\s*\}\}[^\n]*$/gim,
    `$1${HOW_IT_WORKS_ADD_ORGANISATION}`,
  );
  const individual = /[ \t]*Individual people can also post events\.?/gi;
  out = out.includes(HOW_IT_WORKS_REGISTER)
    ? out.replace(individual, "")
    : out.replace(individual, " Anyone is welcome to post events as well.");
  return out.replace(/,?[ \t]*and the personal part of your email can be hidden\.?/gi, ".");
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
  if (rows[0]) return { subject: withHoodCircleName(rows[0].subject), body: withAgreedWording(rows[0].body), saved: true };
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
    [campaign, withHoodCircleName(subject).trim(), withAgreedWording(body.replace(/\r\n/g, "\n")).trim()],
  );
}

export async function resetTemplate(campaign: CampaignKey): Promise<void> {
  await getCampaign(campaign);
  await sql("delete from campaign_templates where campaign = $1", [campaign]);
}
