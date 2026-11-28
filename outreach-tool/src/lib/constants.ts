export const OWNER_EMAIL = "kayekwok@gmail.com";
/** Fixed inbox for the "Send test to hello@…" button. Not a login, and not the From address. */
export const TEST_INBOX = "hello@myhoodcircle.com";

export const CATEGORIES = ["government", "organisation", "social"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  government: "Government department",
  organisation: "Private organisation or charity",
  social: "Social media individual",
};

export const STATUSES = ["new", "emailed", "unsubscribed", "bounced"] as const;
export type Status = (typeof STATUSES)[number];

export const INCORPORATION_STATUSES = ["incorporated", "unincorporated", "unknown"] as const;
export type Incorporation = (typeof INCORPORATION_STATUSES)[number];

export const INCORPORATION_LABELS: Record<Incorporation, string> = {
  incorporated: "Incorporated",
  unincorporated: "Unincorporated",
  unknown: "Unknown (treat as unincorporated)",
};

export const INCORPORATION_SHORT: Record<Incorporation, string> = {
  incorporated: "Incorporated",
  unincorporated: "Unincorporated",
  unknown: "Unknown",
};

export const INCORPORATION_EXPLANATION: Record<Incorporation, string> = {
  incorporated:
    "Councils and other government bodies, limited companies, registered CIOs and charitable companies can be cold-emailed without prior consent. The identity footer and a working opt-out are still required.",
  unincorporated:
    "Sole traders, ordinary partnerships and unincorporated groups (including unincorporated charity trusts) need prior consent before any cold email.",
  unknown: "Not clear from the page. Treat this contact as unincorporated, which needs prior consent, until you have checked.",
};

export type CampaignKey = string;

/** Who a campaign can be aimed at. Social media individuals are never emailed. */
export const TARGET_CATEGORIES = ["government", "organisation"] as const;
export type TargetCategory = (typeof TARGET_CATEGORIES)[number];

function intFromEnv(name: string, fallback: number, max: number): number {
  const raw = Number.parseInt(process.env[name] ?? "", 10);
  if (!Number.isFinite(raw) || raw < 1) return fallback;
  return Math.min(raw, max);
}

export const DEFAULT_SEND_GAP_SECONDS = 6;
export const MAX_SEND_GAP_SECONDS = 300;

export const LIMITS = {
  get maxPerRun() {
    return intFromEnv("OUTREACH_MAX_PER_RUN", 50, 200);
  },
  get maxPerDay() {
    return intFromEnv("OUTREACH_MAX_PER_DAY", 100, 500);
  },
  batchSize: 5,
  batchDelayMs: 3000,
  get liveGapMs() {
    return intFromEnv("OUTREACH_SEND_GAP_SECONDS", DEFAULT_SEND_GAP_SECONDS, MAX_SEND_GAP_SECONDS) * 1000;
  },
  maxTestsPerDay: 10,
  maxSearchesPerDay: 60,
  maxContactsPerPage: 50,
};

/** Live sends go out one at a time with a fixed gap (default 6 s, about 10 a minute). Dry-runs keep the quick batches. */
export function sendPacing(mode: "dry-run" | "live"): { batchSize: number; delayMs: number } {
  if (mode === "live") return { batchSize: 1, delayMs: LIMITS.liveGapMs };
  return { batchSize: LIMITS.batchSize, delayMs: LIMITS.batchDelayMs };
}

export const FOOTER_IDENTITY_LINE = "My Hood Circle is operated by Man Kit Kwok";
/** Contact in the footer is this website only. No phone number and no postal address. */
export const FOOTER_WEBSITE_URL = "https://myhoodcircle.com";
/** PNG logo for HTML email signatures (Gmail and Outlook block SVG images). */
export const SIGNATURE_LOGO_URL = "https://myhoodcircle.com/brand/logo.png";
export const SIGNATURE_CONTACT_EMAIL = "hello@myhoodcircle.com";
/** Stands in for the recipient's government address in previews and test sends. */
export const EXAMPLE_GOV_EMAIL = "events@example.gov.uk";

/** Display name of the person the emails come from; fills {{sender_name}}. Not the legal name, which is in the footer. */
export const SENDER_NAME = "Alex Smith";

/** Grey, not black. Kept dark enough to read on white. */
export const FOOTER_COLOUR = "#6b7280";
/** Smaller than the 15px body. */
export const FOOTER_FONT_SIZE_PX = 11;
