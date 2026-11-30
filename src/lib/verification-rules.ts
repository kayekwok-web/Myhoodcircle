import type { CampaignConfig } from "./campaign-config.ts";

/**
 * Pure rules for the yearly verification campaign. Nothing here reads the
 * clock or the database: callers pass `now`, so every rule can be tested.
 */

export type ProfileFacts = {
  status: "active" | "hidden";
  /** "Myself" is never part of the campaign. */
  isDefault: boolean;
  lastVerifiedAt: Date | null;
};

export type StateFacts = {
  firstEmailQueuedAt: Date | null;
  firstEmailSentAt: Date | null;
  reminderQueuedAt: Date | null;
  reminderSentAt: Date | null;
  verifiedInCampaignAt: Date | null;
};

const DAY_MS = 24 * 60 * 60 * 1000;

export function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * DAY_MS);
}

/** Calendar-month subtraction in UTC, clamping to the last day of short months. */
export function subtractMonths(date: Date, months: number): Date {
  const total = date.getUTCFullYear() * 12 + date.getUTCMonth() - months;
  const year = Math.floor(total / 12);
  const month = total - year * 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const day = Math.min(date.getUTCDate(), lastDay);
  return new Date(
    Date.UTC(
      year,
      month,
      day,
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds(),
      date.getUTCMilliseconds(),
    ),
  );
}

export function campaignStart(year: number, cfg: CampaignConfig): Date {
  return new Date(Date.UTC(year, cfg.startMonth - 1, cfg.startDay));
}

/** The earliest hide date falls in the year after the campaign year. */
export function earliestHide(year: number, cfg: CampaignConfig): Date {
  return new Date(Date.UTC(year + 1, cfg.earliestHideMonth - 1, cfg.earliestHideDay));
}

/**
 * Which year's campaign applies at `now`: the latest one that has started.
 * Early January still belongs to the campaign that opened the previous December.
 */
export function campaignYearFor(now: Date, cfg: CampaignConfig): number {
  const year = now.getUTCFullYear();
  return now.getTime() >= campaignStart(year, cfg).getTime() ? year : year - 1;
}

/** First emails go out from the campaign start for `firstEmailWindowDays`; reminders and hiding follow later. */
export function isFirstEmailWindowOpen(year: number, cfg: CampaignConfig, now: Date): boolean {
  const start = campaignStart(year, cfg);
  return (
    now.getTime() >= start.getTime() &&
    now.getTime() < addDays(start, cfg.firstEmailWindowDays).getTime()
  );
}

/** Has the profile been verified recently enough to be left alone? */
export function verifiedRecently(
  lastVerifiedAt: Date | null,
  cfg: CampaignConfig,
  now: Date,
): boolean {
  if (lastVerifiedAt === null) return false;
  return lastVerifiedAt.getTime() > subtractMonths(now, cfg.eligibleAfterMonths).getTime();
}

/** Eligible = active AND last verified more than `eligibleAfterMonths` ago (or never). */
export function isEligibleProfile(profile: ProfileFacts, cfg: CampaignConfig, now: Date): boolean {
  return (
    profile.status === "active" &&
    !profile.isDefault &&
    !verifiedRecently(profile.lastVerifiedAt, cfg, now)
  );
}

export function isEligibleForFirstEmail(
  profile: ProfileFacts,
  state: StateFacts | null,
  year: number,
  cfg: CampaignConfig,
  now: Date,
): boolean {
  if (!isFirstEmailWindowOpen(year, cfg, now)) return false;
  if (state?.firstEmailQueuedAt || state?.firstEmailSentAt) return false;
  return isEligibleProfile(profile, cfg, now);
}

/** Still unverified since the first email went out. */
export function unverifiedSinceFirstEmail(profile: ProfileFacts, state: StateFacts): boolean {
  if (state.verifiedInCampaignAt) return false;
  if (!state.firstEmailSentAt) return true;
  return (
    profile.lastVerifiedAt === null ||
    profile.lastVerifiedAt.getTime() <= state.firstEmailSentAt.getTime()
  );
}

export function isReminderDue(
  profile: ProfileFacts,
  state: StateFacts,
  cfg: CampaignConfig,
  now: Date,
): boolean {
  if (profile.status !== "active" || profile.isDefault) return false;
  if (!state.firstEmailSentAt || state.reminderQueuedAt || state.reminderSentAt) return false;
  if (!unverifiedSinceFirstEmail(profile, state)) return false;
  return now.getTime() >= addDays(state.firstEmailSentAt, cfg.reminderAfterDays).getTime();
}

/**
 * A profile is hidden only when ALL hold: it actually received both the first
 * email and the reminder (confirmed sent, not merely queued), the reminder is at
 * least `hideAfterReminderDays` old, it is still unverified, the earliest hide date
 * has passed, and the campaign is not paused. A never-emailed profile is never hidden.
 */
export function shouldHide(
  profile: ProfileFacts,
  state: StateFacts | null,
  year: number,
  cfg: CampaignConfig,
  now: Date,
  paused: boolean,
): boolean {
  if (paused || !state) return false;
  if (profile.status !== "active" || profile.isDefault) return false;
  if (!state.firstEmailSentAt || !state.reminderSentAt) return false;
  if (now.getTime() < addDays(state.reminderSentAt, cfg.hideAfterReminderDays).getTime()) return false;
  if (now.getTime() < earliestHide(year, cfg).getTime()) return false;
  return unverifiedSinceFirstEmail(profile, state);
}
