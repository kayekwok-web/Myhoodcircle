import { sql } from "./db.ts";
import { assertCampaignContent, RuleError } from "./campaign-rules.ts";
import { TARGET_CATEGORIES, type TargetCategory } from "./constants.ts";

export type Campaign = {
  key: string;
  name: string;
  description: string;
  category: TargetCategory;
};

export const CAMPAIGN_NAME_MAX = 80;
export const CAMPAIGN_DESCRIPTION_MAX = 400;
const KEY_LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
export const MAX_CAMPAIGNS = KEY_LETTERS.length;

export type CampaignInput = { name: string; description?: string; category: string };

export async function listCampaigns(): Promise<Campaign[]> {
  return sql<Campaign>("select key, name, description, category from campaigns order by position, key");
}

export async function findCampaign(key: string): Promise<Campaign | null> {
  const rows = await sql<Campaign>("select key, name, description, category from campaigns where key = $1", [key]);
  return rows[0] ?? null;
}

export async function getCampaign(key: string): Promise<Campaign> {
  const found = await findCampaign(key);
  if (!found) throw new RuleError("Unknown campaign.");
  return found;
}

function cleanInput(input: CampaignInput): { name: string; description: string; category: TargetCategory } {
  const name = String(input.name ?? "").replace(/\s+/g, " ").trim();
  const description = String(input.description ?? "").replace(/\s+/g, " ").trim();
  if (!name) throw new RuleError("Give the campaign a name.");
  if (name.length > CAMPAIGN_NAME_MAX) throw new RuleError(`The name is too long (${CAMPAIGN_NAME_MAX} characters at most).`);
  if (description.length > CAMPAIGN_DESCRIPTION_MAX) {
    throw new RuleError(`The description is too long (${CAMPAIGN_DESCRIPTION_MAX} characters at most).`);
  }
  const category = TARGET_CATEGORIES.find((c) => c === input.category);
  if (!category) throw new RuleError("Choose who this campaign is for.");
  return { name, description, category };
}

async function assertNameFree(name: string, exceptKey: string): Promise<void> {
  const clash = await sql("select 1 from campaigns where lower(name) = lower($1) and key <> $2", [name, exceptKey]);
  if (clash.length > 0) throw new RuleError("Another campaign already has that name.");
}

export async function createCampaign(input: CampaignInput): Promise<Campaign> {
  const clean = cleanInput(input);
  await assertNameFree(clean.name, "");
  for (let attempt = 0; attempt < 3; attempt++) {
    const used = new Set((await sql<{ key: string }>("select key from campaigns")).map((r) => r.key));
    const key = [...KEY_LETTERS].find((letter) => !used.has(letter));
    if (!key) throw new RuleError(`You can have up to ${MAX_CAMPAIGNS} campaigns.`);
    const rows = await sql<Campaign>(
      `insert into campaigns (key, name, description, category, position)
       values ($1, $2, $3, $4, (select coalesce(max(position), 0) + 1 from campaigns))
       on conflict (key) do nothing
       returning key, name, description, category`,
      [key, clean.name, clean.description, clean.category],
    );
    if (rows[0]) return rows[0];
  }
  throw new RuleError("Could not create the campaign. Please try again.");
}

export async function updateCampaign(key: string, input: CampaignInput): Promise<Campaign> {
  const existing = await getCampaign(key);
  const clean = cleanInput(input);
  await assertNameFree(clean.name, key);
  if (clean.category !== existing.category) {
    const waiting = await sql<{ n: string }>(
      `select count(*) as n from send_queue q join send_runs r on r.id = q.run_id
       where r.campaign = $1 and r.status = 'running' and q.state in ('queued', 'sending')`,
      [key],
    );
    if (Number(waiting[0].n) > 0) {
      throw new RuleError("This campaign still has emails waiting in the send queue. Let the queue finish before changing who it is for.");
    }
    const saved = await sql<{ subject: string; body: string }>("select subject, body from campaign_templates where campaign = $1", [key]);
    if (saved[0]) assertCampaignContent(clean.category, saved[0].subject, saved[0].body);
  }
  const rows = await sql<Campaign>(
    `update campaigns set name = $2, description = $3, category = $4, updated_at = now()
     where key = $1 returning key, name, description, category`,
    [key, clean.name, clean.description, clean.category],
  );
  return rows[0];
}
