import { format, isSameDay, isSaturday, isSunday, parseISO } from "date-fns";
import { distanceMiles, formatDistance, primaryPlace } from "@/lib/geo";
import { formatRecurrence } from "@/lib/recurrence";
import { formatMinutes, minutesFromDate } from "@/lib/time-range";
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

function matchesWhen(
  activity: Activity,
  when: FilterState["when"],
  now = new Date(),
): boolean {
  if (when === "any") return true;
  const occ = nextRelevantOccurrence(activity, now);
  if (!occ) return false;
  const start = parseISO(occ.startsAt);

  if (when === "today") return isSameDay(start, now);
  if (when === "tomorrow") {
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    return isSameDay(start, tomorrow);
  }
  if (when === "weekend") {
    const end = new Date(now);
    end.setDate(end.getDate() + 7);
    return (
      start >= now &&
      start <= end &&
      (isSaturday(start) || isSunday(start))
    );
  }
  // next7
  const end = new Date(now);
  end.setDate(end.getDate() + 7);
  return start >= now && start <= end;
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
  const minutes = minutesFromDate(parseISO(occ.startsAt));
  return (
    minutes >= filters.timeStartMinutes && minutes <= filters.timeEndMinutes
  );
}

export function formatWhenChipLabel(filters: FilterState): string {
  const dayLabels: Record<FilterState["when"], string> = {
    any: "When",
    today: "Today",
    tomorrow: "Tomorrow",
    weekend: "This weekend",
    next7: "Next 7 days",
  };
  const day = dayLabels[filters.when];
  if (filters.timeStartMinutes === null || filters.timeEndMinutes === null) {
    return day;
  }
  if (filters.timePreset === "am") {
    return filters.when === "any" ? "AM" : `${day} · AM`;
  }
  if (filters.timePreset === "pm") {
    return filters.when === "any" ? "PM" : `${day} · PM`;
  }
  const range = `${formatMinutes(filters.timeStartMinutes)}–${formatMinutes(filters.timeEndMinutes)}`;
  return filters.when === "any" ? range : `${day} · ${range}`;
}

export function isWhenFilterActive(filters: FilterState): boolean {
  return (
    filters.when !== "any" ||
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
    if (!matchesWhen(activity, filters.when)) return false;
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

export const defaultFilters: FilterState = {
  when: "any",
  timeStartMinutes: null,
  timeEndMinutes: null,
  timePreset: null,
  ages: [],
  specialAges: [],
  categoryIds: [],
  more: [],
  keyword: "",
  where: {
    label: "Wymondham, Norfolk",
    lat: 52.5703,
    lng: 1.1157,
    kind: "town",
  },
};

/** Default timeline handles before the user picks a clock-time filter. */
export const defaultTimelineRange = {
  startMinutes: 8 * 60,
  endMinutes: 12 * 60,
} as const;
