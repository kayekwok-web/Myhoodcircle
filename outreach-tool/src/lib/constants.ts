export const OWNER_EMAIL = "kayekwok@gmail.com";

export const CATEGORIES = ["government", "organisation", "social"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  government: "Government department",
  organisation: "Private organisation or charity",
  social: "Social media individual",
};

export const STATUSES = ["new", "emailed", "unsubscribed", "bounced"] as const;
export type Status = (typeof STATUSES)[number];

export type CampaignKey = "A" | "B";
export const CAMPAIGN_KEYS: CampaignKey[] = ["A", "B"];

export const CAMPAIGN_CATEGORY: Record<CampaignKey, Category> = {
  A: "government",
  B: "organisation",
};

export const CAMPAIGN_LABELS: Record<CampaignKey, string> = {
  A: "Campaign A: government departments",
  B: "Campaign B: private organisations and charities",
};

function intFromEnv(name: string, fallback: number, max: number): number {
  const raw = Number.parseInt(process.env[name] ?? "", 10);
  if (!Number.isFinite(raw) || raw < 1) return fallback;
  return Math.min(raw, max);
}

export const LIMITS = {
  get maxPerRun() {
    return intFromEnv("OUTREACH_MAX_PER_RUN", 50, 200);
  },
  get maxPerDay() {
    return intFromEnv("OUTREACH_MAX_PER_DAY", 100, 500);
  },
  batchSize: 5,
  batchDelayMs: 3000,
  maxTestsPerDay: 10,
  maxSearchesPerDay: 60,
  maxContactsPerPage: 50,
};

export const FOOTER_IDENTITY_LINE = "My Hood Circle is operated by Kit Kwok";
export const FOOTER_COLOUR = "#6b7280";
export const FOOTER_FONT_SIZE_PX = 12;
