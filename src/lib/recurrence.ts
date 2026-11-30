import type { Occurrence, RecurrencePattern } from "@/lib/types";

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

export type RepeatOption = "none" | "daily" | "weekly" | "fortnightly" | "monthly";

export const REPEAT_LABELS: Record<RepeatOption, string> = {
  none: "Does not repeat",
  daily: "Every day",
  weekly: "Every week",
  fortnightly: "Every 2 weeks",
  monthly: "Every month",
};

export function repeatToPattern(
  option: RepeatOption,
  weekdays: readonly number[] = [],
): RecurrencePattern | null {
  if (option === "daily") return { kind: "every", interval: 1, unit: "day" };
  if (option === "weekly") {
    const days = normaliseWeekdays(weekdays);
    return days.length > 0
      ? { kind: "every", interval: 1, unit: "week", weekdays: days }
      : { kind: "every", interval: 1, unit: "week" };
  }
  if (option === "fortnightly") {
    return { kind: "every", interval: 2, unit: "week" };
  }
  if (option === "monthly") return { kind: "every", interval: 1, unit: "month" };
  return null;
}

export function patternToRepeat(
  pattern: RecurrencePattern | undefined | null,
): RepeatOption {
  if (pattern?.kind !== "every") return "none";
  if (pattern.unit === "day" && pattern.interval === 1) return "daily";
  if (pattern.unit === "week" && pattern.interval === 1) return "weekly";
  if (pattern.unit === "week" && pattern.interval === 2) return "fortnightly";
  if (pattern.unit === "month" && pattern.interval === 1) return "monthly";
  return "none";
}

export function isRepeatOption(value: unknown): value is RepeatOption {
  return (
    value === "none" ||
    value === "daily" ||
    value === "weekly" ||
    value === "fortnightly" ||
    value === "monthly"
  );
}

/** ISO weekdays 1 (Monday) to 7 (Sunday), sorted, without duplicates or invalid values. */
export function normaliseWeekdays(days: readonly unknown[]): number[] {
  const valid = days.filter((d): d is number => Number.isInteger(d) && (d as number) >= 1 && (d as number) <= 7);
  return [...new Set(valid)].sort((a, b) => a - b);
}

const LONDON = "Europe/London";
const MAX_EXPANDED = 8;
const MAX_STEPS = 400;
/** Safety bound on days scanned when looking for the next few occurrences. */
const MAX_DAY_SCAN = 4000;

type WallParts = {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
};

function londonParts(ms: number): WallParts {
  const out: Record<string, number> = {};
  for (const p of new Intl.DateTimeFormat("en-GB", {
    timeZone: LONDON,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(ms)) {
    if (p.type !== "literal") out[p.type] = Number(p.value);
  }
  return out as WallParts;
}

function londonWallToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
): number {
  const target = Date.UTC(year, month - 1, day, hour, minute);
  let t = target;
  for (let i = 0; i < 2; i++) {
    const w = londonParts(t);
    const wallAsUtc = Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute);
    t = target - (wallAsUtc - t);
  }
  return t;
}

function dateKey(w: WallParts): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${w.year}-${pad(w.month)}-${pad(w.day)}`;
}

function isoWeekday(year: number, month: number, day: number): number {
  const w = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return w === 0 ? 7 : w;
}

type YMD = { y: number; m: number; d: number };

/** The series' calendar dates in order, forever; callers stop it. */
function* seriesDates(base: WallParts, pattern: Extract<RecurrencePattern, { kind: "every" }>): Generator<YMD> {
  if (pattern.unit === "day" || (pattern.unit === "week" && (pattern.weekdays?.length ?? 0) > 0)) {
    const days = pattern.unit === "week" ? pattern.weekdays ?? [] : [];
    const startMonday = Date.UTC(base.year, base.month - 1, base.day) -
      (isoWeekday(base.year, base.month, base.day) - 1) * 86_400_000;
    for (let i = 0; i < MAX_DAY_SCAN; i++) {
      const dt = new Date(Date.UTC(base.year, base.month - 1, base.day + i));
      const y = dt.getUTCFullYear();
      const m = dt.getUTCMonth() + 1;
      const d = dt.getUTCDate();
      if (pattern.unit === "day") {
        if (i % pattern.interval === 0) yield { y, m, d };
        continue;
      }
      const week = Math.floor((dt.getTime() - startMonday) / (7 * 86_400_000));
      if (week % pattern.interval === 0 && days.includes(isoWeekday(y, m, d))) yield { y, m, d };
    }
    return;
  }
  for (let k = 0; k < MAX_STEPS; k++) {
    if (pattern.unit === "week") {
      const dt = new Date(Date.UTC(base.year, base.month - 1, base.day + 7 * pattern.interval * k));
      yield { y: dt.getUTCFullYear(), m: dt.getUTCMonth() + 1, d: dt.getUTCDate() };
    } else {
      const total = base.month - 1 + pattern.interval * k * (pattern.unit === "year" ? 12 : 1);
      const y = base.year + Math.floor(total / 12);
      const m = (total % 12) + 1;
      yield { y, m, d: Math.min(base.day, new Date(Date.UTC(y, m, 0)).getUTCDate()) };
    }
  }
}

/**
 * Upcoming occurrences for a daily / weekly / fortnightly / monthly rule, stepped in UK
 * wall-clock time so a 10:00 class stays at 10:00 across the clock change.
 * `count` is the number of dates in the series (skipped dates still use up a slot);
 * `skip` lists YYYY-MM-DD dates that do not happen.
 */
export function expandOccurrences(input: {
  idPrefix: string;
  startsAt: string;
  endsAt: string;
  pattern: RecurrencePattern;
  endsOn?: string | null;
  count?: number | null;
  skip?: readonly string[];
  now?: Date;
}): Occurrence[] {
  const { pattern } = input;
  if (pattern.kind !== "every") return [];
  const startMs = Date.parse(input.startsAt);
  const endMs = Date.parse(input.endsAt);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return [];
  const duration = Math.max(endMs - startMs, 0);
  const now = (input.now ?? new Date()).getTime();
  const base = londonParts(startMs);
  const skip = new Set(input.skip ?? []);
  const out: Occurrence[] = [];

  let k = 0;
  for (const date of seriesDates(base, pattern)) {
    if (out.length >= MAX_EXPANDED) break;
    if (input.count && k >= input.count) break;
    const index = k++;
    const occStart = londonWallToUtc(date.y, date.m, date.d, base.hour, base.minute);
    const key = dateKey(londonParts(occStart));
    if (input.endsOn && key > input.endsOn) break;
    if (skip.has(key)) continue;
    if (occStart + duration < now) continue;
    out.push({
      id: `${input.idPrefix}-${index}`,
      startsAt: new Date(occStart).toISOString(),
      endsAt: new Date(occStart + duration).toISOString(),
    });
  }
  return out;
}

export type RepeatRule =
  | { ok: true; pattern: RecurrencePattern | null; endsOn: string | null; count: number | null; skip: string[] }
  | { ok: false; error: string };

/**
 * Validates the organiser's repeat choice. An end time is optional (a repeating
 * activity without one just has no end time). Either "until" or "number of
 * times" may be given; with neither, the default end date applies.
 */
export function resolveRepeatInput(input: {
  repeat?: unknown;
  repeatUntil?: unknown;
  repeatCount?: unknown;
  repeatWeekdays?: unknown;
  skipDates?: unknown;
  startsAt?: string | null;
  endsAt?: string | null;
}): RepeatRule {
  const option = isRepeatOption(input.repeat) ? input.repeat : "none";
  const weekdays = Array.isArray(input.repeatWeekdays) ? normaliseWeekdays(input.repeatWeekdays) : [];
  const pattern = repeatToPattern(option, weekdays);
  if (!pattern) return { ok: true, pattern: null, endsOn: null, count: null, skip: [] };
  if (!input.startsAt) {
    return { ok: false, error: "Add a start time to repeat an activity." };
  }
  const start = Date.parse(input.startsAt);
  if (!Number.isFinite(start)) return { ok: false, error: "Enter a valid start time." };
  if (input.endsAt && Date.parse(input.endsAt) < start) {
    return { ok: false, error: "The end time must be after the start time." };
  }
  const startKey = dateKey(londonParts(start));

  let count: number | null = null;
  if (input.repeatCount !== undefined && input.repeatCount !== null && input.repeatCount !== "") {
    const n = Number(input.repeatCount);
    if (!Number.isInteger(n) || n < 1) {
      return { ok: false, error: "Number of times must be a whole number, 1 or more." };
    }
    count = n;
  }

  let endsOn: string | null = null;
  if (typeof input.repeatUntil === "string" && input.repeatUntil.trim()) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.repeatUntil)) {
      return { ok: false, error: "Repeat-until date is not valid." };
    }
    endsOn = input.repeatUntil;
    if (endsOn < startKey) {
      return { ok: false, error: "Repeat-until date must be after the first date." };
    }
  } else if (count === null) {
    endsOn = defaultRecurrenceEndDate(new Date(start));
  }

  const skip = Array.isArray(input.skipDates)
    ? [...new Set(input.skipDates.filter((d): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort()
    : [];
  return { ok: true, pattern, endsOn, count, skip };
}
