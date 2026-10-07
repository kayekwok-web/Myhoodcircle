import type { RecurrencePattern } from "@/lib/types";

const WEEKDAYS: Record<
  Extract<RecurrencePattern, { kind: "nth_weekday" }>["weekday"],
  string
> = {
  monday: "Monday",
  tuesday: "Tuesday",
  wednesday: "Wednesday",
  thursday: "Thursday",
  friday: "Friday",
  saturday: "Saturday",
  sunday: "Sunday",
};

const NTH: Record<
  Extract<RecurrencePattern, { kind: "nth_weekday" }>["nth"],
  string
> = {
  first: "First",
  second: "Second",
  third: "Third",
  fourth: "Fourth",
  last: "Last",
};

function ordinal(n: number): string {
  const j = n % 10;
  const k = n % 100;
  if (j === 1 && k !== 11) return `${n}st`;
  if (j === 2 && k !== 12) return `${n}nd`;
  if (j === 3 && k !== 13) return `${n}rd`;
  return `${n}th`;
}

export function formatRecurrence(pattern: RecurrencePattern): string {
  if (pattern.kind === "every") {
    const { interval, unit } = pattern;
    if (interval === 1) {
      if (unit === "day") return "Every day";
      if (unit === "week") return "Every week";
      if (unit === "month") return "Every month";
      return "Every year";
    }
    const plural = unit === "day" ? "days" : `${unit}s`;
    return `Every ${interval} ${plural}`;
  }

  if (pattern.kind === "nth_weekday") {
    return `${NTH[pattern.nth]} ${WEEKDAYS[pattern.weekday]} of every month`;
  }

  return `${ordinal(pattern.day)} of every month`;
}

/** Default end: 31 Dec current year (Jan–Aug) or next year (Sep–Dec). */
export function defaultRecurrenceEndDate(from: Date = new Date()): string {
  const year =
    from.getMonth() <= 7 ? from.getFullYear() : from.getFullYear() + 1;
  return `${year}-12-31`;
}
