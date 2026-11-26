import { format, parseISO } from "date-fns";
import { distanceMiles, formatDistance, primaryPlace } from "@/lib/geo";
import { formatRecurrence } from "@/lib/recurrence";
import { matchesSendChoices } from "@/lib/send-access";
import {
  TRACK_END,
  defaultTimeForDates,
  formatMinutes,
  minutesFromDate,
  parseDateKey,
  toDateKey,
} from "@/lib/time-range";
import type { Activity, FilterState, Occurrence, SearchLocation } from "@/lib/types";

export function activityMatchesAges(
  activity: Activity,
  ages: number[],
  specialAges: FilterState["specialAges"],
): boolean {
  if (ages.length === 0 && specialAges.length === 0) return true;

  for (const special of specialAges) {
    if (special === "18+") {
      if (activity.ageMax !== undefined && activity.ageMax < 18) return false;
      if (activity.ageMin !== undefined && activity.ageMin > 18) {
        /* still may cover 18+ range if min is higher — ok */
      }
      const coversAdult =
        activity.ageSpecial?.includes("18+") ||
        activity.ageMax === undefined ||
        activity.ageMax >= 18;
      if (!coversAdult) return false;
    }
    if (special === "60+" && !coversSpecial(activity, "60+", 60)) return false;
    if (special === "65+" && !coversSpecial(activity, "65+", 65)) return false;
  }

  // AND logic: activity must suit ALL selected numeric ages
  for (const age of ages) {
    if (!ageInRange(activity, age)) return false;
  }
  return true;
}

function coversSpecial(
  activity: Activity,
  key: "60+" | "65+",
  min: number,
): boolean {
  if (activity.ageSpecial?.includes(key)) return true;
  if (activity.ageMax !== undefined && activity.ageMax < min) return false;
  if (activity.ageMin !== undefined && activity.ageMin > min + 20) return false;
  return (
    activity.ageMax === undefined ||
    activity.ageMax >= min ||
    (activity.ageMin !== undefined && activity.ageMin >= min)
  );
}

function ageInRange(activity: Activity, age: number): boolean {
  if (activity.ageRules.some((r) => ruleBlocksAge(r, age))) return false;
  if (activity.ageMin !== undefined && age < activity.ageMin) return false;
  if (activity.ageMax !== undefined && age > activity.ageMax) return false;
  if (
    activity.ageMin === undefined &&
    activity.ageMax === undefined &&
    !activity.ageSpecial?.length &&
    !activity.ageRules.length
  ) {
    return true;
  }
  return (
    (activity.ageMin === undefined || age >= activity.ageMin) &&
    (activity.ageMax === undefined || age <= activity.ageMax)
  );
}

function ruleBlocksAge(
  rule: Activity["ageRules"][number],
  age: number,
): boolean {
  const min = rule.minAge ?? 0;
  const max = rule.maxAge ?? 200;
  if (age < min || age > max) return false;
  return rule.kind === "not_admitted";
}

function nextRelevantOccurrence(
  activity: Activity,
  now = new Date(),
): Occurrence | undefined {
  return activity.occurrences
    .filter((o) => !o.cancelled && parseISO(o.endsAt) >= now)
    .sort(
      (a, b) => parseISO(a.startsAt).getTime() - parseISO(b.startsAt).getTime(),
    )[0];
}

function matchesDateRange(
  activity: Activity,
  filters: FilterState,
  now = new Date(),
): boolean {
  if (!filters.dateStart) return true;
  const occ = nextRelevantOccurrence(activity, now);
  if (!occ) return false;
  const day = toDateKey(parseISO(occ.startsAt));
  const start = filters.dateStart;
  const end = filters.dateEnd ?? filters.dateStart;
  return day >= start && day <= end;
}

function matchesTimeOfDay(
  activity: Activity,
  filters: FilterState,
  now = new Date(),
): boolean {
  if (filters.timeStartMinutes === null || filters.timeEndMinutes === null) {
    return true;
  }
  const occ = nextRelevantOccurrence(activity, now);
  if (!occ) return false;
  const start = parseISO(occ.startsAt);
  const end = parseISO(occ.endsAt);
  const startMin = minutesFromDate(start);
  // Multi-day / all-day style occurrences stay visible across the day window.
  const endMin =
    toDateKey(end) !== toDateKey(start) ? TRACK_END : minutesFromDate(end);
  return (
    startMin <= filters.timeEndMinutes && endMin >= filters.timeStartMinutes
  );
}

export function formatWhenChipLabel(filters: FilterState): string {
  if (!filters.dateStart) {
    if (filters.timeStartMinutes === null || filters.timeEndMinutes === null) {
      return "When";
    }
    if (filters.timePreset === "am") return "AM";
    if (filters.timePreset === "pm") return "PM";
    return `${formatMinutes(filters.timeStartMinutes)}–${formatMinutes(filters.timeEndMinutes)}`;
  }

  const start = parseDateKey(filters.dateStart);
  const dayLabel = filters.dateEnd && filters.dateEnd !== filters.dateStart
    ? `${format(start, "d MMM")}–${format(parseDateKey(filters.dateEnd), "d MMM")}`
    : format(start, "EEE d MMM");

  if (filters.timeStartMinutes === null || filters.timeEndMinutes === null) {
    return dayLabel;
  }
  if (filters.timePreset === "am") return `${dayLabel} · AM`;
  if (filters.timePreset === "pm") return `${dayLabel} · PM`;
  return `${dayLabel} · ${formatMinutes(filters.timeStartMinutes)}–${formatMinutes(filters.timeEndMinutes)}`;
}

export function isWhenFilterActive(filters: FilterState): boolean {
  return (
    filters.dateStart !== null ||
    (filters.timeStartMinutes !== null && filters.timeEndMinutes !== null)
  );
}

export function filterActivities(
  activities: Activity[],
  filters: FilterState,
): Array<Activity & { distanceMiles?: number }> {
  const published = activities.filter(
    (a) => a.published && a.status === "published",
  );

  const filtered = published.filter((activity) => {
    if (filters.organiser && activity.organisationId !== filters.organiser.id) {
      return false;
    }
    if (!matchesDateRange(activity, filters)) return false;
    if (!matchesTimeOfDay(activity, filters)) return false;
    if (
      !activityMatchesAges(activity, filters.ages, filters.specialAges)
    ) {
      return false;
    }
    if (
      filters.categoryIds.length > 0 &&
      !filters.categoryIds.some((id) => activity.categoryIds.includes(id))
    ) {
      return false;
    }
    if (
      filters.more.length > 0 &&
      !filters.more.every((tag) => activity.tags.includes(tag))
    ) {
      return false;
    }
    if (!matchesSendChoices(activity.sendAccess, filters.send)) return false;
    if (filters.keyword.trim()) {
      const q = filters.keyword.trim().toLowerCase();
      const hay = [
        activity.name,
        ...activity.keywords,
        activity.suitableForText ?? "",
        activity.organisationName,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (
      filters.categoryIds.includes("cat-other") &&
      filters.otherCategoryText.trim()
    ) {
      const q = filters.otherCategoryText.trim().toLowerCase();
      const hay = [
        activity.name,
        ...activity.keywords,
        activity.suitableForText ?? "",
        activity.organisationName,
      ]
        .join(" ")
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const withDistance: Array<Activity & { distanceMiles?: number }> =
    filtered.map((activity) => {
      if (!filters.where) return { ...activity };
      const place = primaryPlace(activity.places);
      if (!place) return { ...activity };
      return {
        ...activity,
        distanceMiles: distanceMiles(filters.where, place),
      };
    });

  if (filters.where) {
    withDistance.sort(
      (a, b) => (a.distanceMiles ?? 9999) - (b.distanceMiles ?? 9999),
    );
  }

  return withDistance;
}

export function formatAgeLabel(activity: Activity): string | null {
  if (activity.ageSpecial?.includes("65+")) return "Ages 65+";
  if (activity.ageSpecial?.includes("60+")) return "Ages 60+";
  if (activity.ageSpecial?.includes("18+")) return "Ages 18+";
  if (activity.ageMin !== undefined && activity.ageMax !== undefined) {
    return `Ages ${activity.ageMin}–${activity.ageMax}`;
  }
  if (activity.ageMin !== undefined) return `Ages ${activity.ageMin}+`;
  if (activity.ageMax !== undefined) return `Ages up to ${activity.ageMax}`;
  return null;
}

export function formatOccurrenceLabel(activity: Activity): string | null {
  const occ = nextRelevantOccurrence(activity);
  if (!occ) return null;
  const start = parseISO(occ.startsAt);
  const end = parseISO(occ.endsAt);
  return `${format(start, "EEE d MMM")} · ${format(start, "h:mm a").toLowerCase()}–${format(end, "h:mm a").toLowerCase()}`;
}

export function formatRepeatLabel(activity: Activity): string | null {
  if (!activity.recurrence) return null;
  if (
    activity.recurrence.kind === "every" &&
    activity.recurrence.interval === 1 &&
    activity.recurrence.unit === "week"
  ) {
    const occ = nextRelevantOccurrence(activity);
    if (occ) {
      return `Every ${format(parseISO(occ.startsAt), "EEEE")}`;
    }
  }
  return formatRecurrence(activity.recurrence);
}

export function locationLabel(
  activity: Activity,
  where: SearchLocation | null,
  distance?: number,
): string {
  const place = primaryPlace(activity.places);
  const name = place?.name ?? "Location TBC";
  if (where && distance !== undefined) {
    return `${name} · ${formatDistance(distance)}`;
  }
  return name;
}

const defaultWhere: SearchLocation = {
  label: "Wymondham, Norfolk",
  lat: 52.5703,
  lng: 1.1157,
  kind: "town",
};

/** Home default: today + current time through end of day + default location. */
export function createDefaultFilters(now = new Date()): FilterState {
  const today = toDateKey(now);
  const time = defaultTimeForDates(today, null, now);
  return {
    dateStart: today,
    dateEnd: null,
    timeStartMinutes: time.startMinutes,
    timeEndMinutes: time.endMinutes,
    timePreset: null,
    ages: [],
    specialAges: [],
    categoryIds: [],
    otherCategoryText: "",
    more: [],
    send: [],
    keyword: "",
    where: defaultWhere,
    organiser: null,
  };
}

export const defaultFilters: FilterState = createDefaultFilters();

/** Visual timeline handles when times are unset in the popover draft. */
export const defaultTimelineRange = {
  startMinutes: 8 * 60,
  endMinutes: 20 * 60,
} as const;
