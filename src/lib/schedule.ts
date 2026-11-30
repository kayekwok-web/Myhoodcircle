import {
  DEFAULT_SEND_ACCESS,
  matchesSendChoices,
  type SendAccess,
  type SendChoice,
} from "./send-access.ts";
import type { Activity, Coupon } from "@/lib/types";

export type ScheduleKind = "activity" | "coupon";
export type ScheduleOwnership = "own" | "co" | "saved";

export type ScheduleRow = {
  key: string;
  kind: ScheduleKind;
  ownership: ScheduleOwnership;
  draft: boolean;
  id: string;
  title: string;
  byline: string;
  /** YYYY-MM-DD in London time, or null (e.g. a coupon with no expiry). */
  dateKey: string | null;
  dateLabel: string;
  href: string | null;
  editHref: string | null;
  /** "Copy" opens the create form prefilled from this item. */
  copyHref: string | null;
  favouriteKey: string | null;
  searchText: string;
  /** Activities only; coupons have no SEND setting. */
  sendAccess: SendAccess | null;
};

export type KindFilter = "all" | ScheduleKind;
export type OwnershipFilter = "all" | ScheduleOwnership;

const ZONE = "Europe/London";

export function dateKeyFor(value: string | number | Date): string {
  return new Date(value).toLocaleDateString("en-CA", { timeZone: ZONE });
}

export function todayKey(now: Date = new Date()): string {
  return dateKeyFor(now);
}

function dateLabel(key: string | null, none: string): string {
  if (!key) return none;
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12)).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** The next occurrence from today, or the most recent one if all are past. */
export function activityDateKey(activity: Activity, today: string): string | null {
  const keys = activity.occurrences
    .filter((o) => !o.cancelled)
    .map((o) => dateKeyFor(o.startsAt))
    .sort();
  if (keys.length === 0) return null;
  return keys.find((k) => k >= today) ?? keys[keys.length - 1];
}

function words(
  parts: Array<string | number | null | undefined | Array<string | undefined | null>>,
): string {
  return parts
    .flat()
    .filter((p): p is string | number => p !== null && p !== undefined && p !== "")
    .join(" ")
    .toLowerCase();
}

export function activityRow(
  activity: Activity,
  ownership: ScheduleOwnership,
  today: string,
): ScheduleRow {
  const draft = !activity.published;
  const key = activityDateKey(activity, today);
  const label = dateLabel(key, "No date yet");
  return {
    key: `activity:${activity.id}`,
    kind: "activity",
    ownership,
    draft,
    id: activity.id,
    title: activity.name || "Untitled activity",
    byline: activity.organisationName,
    dateKey: key,
    dateLabel: label,
    href: draft ? null : `/activities/${activity.slug}`,
    editHref: ownership !== "saved" ? `/activities/${activity.id}/edit` : null,
    copyHref: ownership !== "saved" ? `/activities/new?reuse=${activity.id}` : null,
    sendAccess: activity.sendAccess ?? DEFAULT_SEND_ACCESS,
    favouriteKey: ownership === "saved" ? `activity:${activity.id}` : null,
    searchText: words([
      activity.name,
      activity.organisationName,
      activity.description,
      activity.priceText,
      activity.suitableForText,
      activity.keywords,
      activity.places.flatMap((p) => [p.name, p.note]),
      label,
      "activity",
      ownership,
      draft ? "draft" : "",
    ]),
  };
}

export function couponRow(
  coupon: Coupon,
  ownership: ScheduleOwnership,
): ScheduleRow {
  const draft = Boolean(coupon.draft);
  const label = coupon.validUntil
    ? `Until ${dateLabel(coupon.validUntil, "")}`
    : "No expiry";
  return {
    key: `coupon:${coupon.id}`,
    kind: "coupon",
    ownership,
    draft,
    id: coupon.id,
    title: coupon.title || "Untitled coupon",
    byline: coupon.merchantName,
    dateKey: coupon.validUntil ?? null,
    dateLabel: label,
    href: draft ? null : `/coupons/${coupon.slug}`,
    editHref: ownership === "own" ? `/coupons/${coupon.id}/edit` : null,
    copyHref: ownership === "own" ? `/coupons/new?copy=${coupon.id}` : null,
    sendAccess: null,
    favouriteKey: ownership === "saved" ? `coupon:${coupon.id}` : null,
    searchText: words([
      coupon.title,
      coupon.merchantName,
      coupon.offer,
      coupon.otherTerms,
      coupon.validUntil,
      label,
      "coupon",
      ownership,
      draft ? "draft" : "",
    ]),
  };
}

const RANK: Record<ScheduleOwnership, number> = { saved: 0, co: 1, own: 2 };

/** Own rows win over co-organised rows, which win over saved rows, for the same item. */
export function mergeRows(rows: ScheduleRow[]): ScheduleRow[] {
  const byKey = new Map<string, ScheduleRow>();
  for (const row of rows) {
    const existing = byKey.get(row.key);
    if (!existing || RANK[row.ownership] > RANK[existing.ownership]) {
      byKey.set(row.key, row);
    }
  }
  return [...byKey.values()];
}

export function matchesFilters(
  row: ScheduleRow,
  filters: { kind: KindFilter; ownership: OwnershipFilter; query: string; send?: SendChoice[] },
): boolean {
  if (filters.kind !== "all" && row.kind !== filters.kind) return false;
  if (filters.ownership !== "all" && row.ownership !== filters.ownership) return false;
  if (filters.send && filters.send.length > 0) {
    if (row.kind !== "activity" || !matchesSendChoices(row.sendAccess ?? undefined, filters.send)) {
      return false;
    }
  }
  const q = filters.query.trim().toLowerCase();
  if (!q) return true;
  return q.split(/\s+/).every((term) => row.searchText.includes(term));
}

export type PastYearGroup = { year: number; rows: ScheduleRow[] };

export type ScheduleSections = {
  drafts: ScheduleRow[];
  upcoming: ScheduleRow[];
  past: PastYearGroup[];
};

const byDateAsc = (a: ScheduleRow, b: ScheduleRow) => {
  if (a.dateKey === b.dateKey) return a.title.localeCompare(b.title);
  if (a.dateKey === null) return 1;
  if (b.dateKey === null) return -1;
  return a.dateKey < b.dateKey ? -1 : 1;
};

/** Drafts, then today-onwards by date, then past items grouped by year (newest first). */
export function buildSections(
  rows: ScheduleRow[],
  filters: { kind: KindFilter; ownership: OwnershipFilter; query: string; send?: SendChoice[] },
  today: string,
): ScheduleSections {
  const shown = rows.filter((r) => matchesFilters(r, filters));
  const drafts = shown.filter((r) => r.draft).sort((a, b) => a.title.localeCompare(b.title));
  const live = shown.filter((r) => !r.draft);
  const upcoming = live
    .filter((r) => r.dateKey === null || r.dateKey >= today)
    .sort(byDateAsc);
  const pastRows = live
    .filter((r) => r.dateKey !== null && r.dateKey < today)
    .sort((a, b) => byDateAsc(b, a));
  const groups = new Map<number, ScheduleRow[]>();
  for (const row of pastRows) {
    const year = Number((row.dateKey as string).slice(0, 4));
    groups.set(year, [...(groups.get(year) ?? []), row]);
  }
  const past = [...groups.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([year, list]) => ({ year, rows: list }));
  return { drafts, upcoming, past };
}
