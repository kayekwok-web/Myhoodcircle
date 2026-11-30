/**
 * Every threshold of the yearly verification campaign is configuration.
 * Environment variables override the defaults; nothing else reads these numbers.
 */
export type CampaignConfig = {
  /** Month (1-12) and day the campaign opens each year. Default 1 Dec. */
  startMonth: number;
  startDay: number;
  /** Earliest date profiles can be hidden, in the year after the start. Default 1 Jan. */
  earliestHideMonth: number;
  earliestHideDay: number;
  /** Only profiles last verified at least this many months ago are emailed. */
  eligibleAfterMonths: number;
  /** Days after the first email before the single reminder goes out. */
  reminderAfterDays: number;
  /** Days after the reminder before a still-unverified profile can be hidden. */
  hideAfterReminderDays: number;
  /** First emails are only queued this many days after the campaign opens. */
  firstEmailWindowDays: number;
  /** Profiles handled per batch step, for both emailing and hiding. */
  batchSize: number;
  /** How long a verify link in an email stays valid, in days. */
  linkValidDays: number;
};

export const DEFAULT_CAMPAIGN_CONFIG: CampaignConfig = {
  startMonth: 12,
  startDay: 1,
  earliestHideMonth: 1,
  earliestHideDay: 1,
  eligibleAfterMonths: 6,
  reminderAfterDays: 14,
  hideAfterReminderDays: 14,
  firstEmailWindowDays: 60,
  batchSize: 500,
  linkValidDays: 90,
};

function int(value: string | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || value.trim() === "") return fallback;
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : fallback;
}

/** "12-01" style month-day value. */
function monthDay(value: string | undefined, fallback: [number, number]): [number, number] {
  const match = /^(\d{1,2})-(\d{1,2})$/.exec((value ?? "").trim());
  if (!match) return fallback;
  const month = Number(match[1]);
  const day = Number(match[2]);
  if (month < 1 || month > 12 || day < 1 || day > 28 + (month === 2 ? 0 : 3)) return fallback;
  return [month, day];
}

export function readCampaignConfig(
  env: Record<string, string | undefined> = process.env,
): CampaignConfig {
  const d = DEFAULT_CAMPAIGN_CONFIG;
  const [startMonth, startDay] = monthDay(env.MHC_CAMPAIGN_START, [d.startMonth, d.startDay]);
  const [earliestHideMonth, earliestHideDay] = monthDay(env.MHC_CAMPAIGN_EARLIEST_HIDE, [
    d.earliestHideMonth,
    d.earliestHideDay,
  ]);
  return {
    startMonth,
    startDay,
    earliestHideMonth,
    earliestHideDay,
    eligibleAfterMonths: int(env.MHC_CAMPAIGN_ELIGIBLE_AFTER_MONTHS, d.eligibleAfterMonths, 0, 120),
    reminderAfterDays: int(env.MHC_CAMPAIGN_REMINDER_AFTER_DAYS, d.reminderAfterDays, 0, 365),
    hideAfterReminderDays: int(env.MHC_CAMPAIGN_HIDE_AFTER_REMINDER_DAYS, d.hideAfterReminderDays, 0, 365),
    firstEmailWindowDays: int(env.MHC_CAMPAIGN_FIRST_EMAIL_WINDOW_DAYS, d.firstEmailWindowDays, 1, 366),
    batchSize: int(env.MHC_CAMPAIGN_BATCH_SIZE, d.batchSize, 1, 100000),
    linkValidDays: int(env.MHC_CAMPAIGN_LINK_VALID_DAYS, d.linkValidDays, 1, 3650),
  };
}
