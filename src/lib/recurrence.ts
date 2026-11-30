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

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function ordinal(n: number): string {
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

  if (pattern.month) {
    return `${ordinal(pattern.day)} of ${MONTH_NAMES[pattern.month - 1]} every year`;
  }
  return `${ordinal(pattern.day)} of every month`;
}

/** Default end: 31 Dec current year (Jan–Aug) or next year (Sep–Dec). */
export function defaultRecurrenceEndDate(from: Date = new Date()): string {
  const year =
    from.getMonth() <= 7 ? from.getFullYear() : from.getFullYear() + 1;
  return `${year}-12-31`;
}

/**
 * True when the chosen "until" date or number of times would run past the end of the
 * year a series can cover, so the form can say the series will stop there.
 */
export function repeatRunsPastYearEnd(input: {
  startsAt: string;
  pattern: RecurrencePattern;
  repeatUntil?: string;
  repeatCount?: number | string | null;
}): boolean {
  const start = Date.parse(input.startsAt);
  if (!Number.isFinite(start)) return false;
  const yearEnd = defaultRecurrenceEndDate(new Date(start));
  if (input.repeatUntil && input.repeatUntil > yearEnd) return true;
  const count = Number(input.repeatCount);
  if (!Number.isInteger(count) || count < 1) return false;
  const dates = expandOccurrences({
    idPrefix: "tip",
    startsAt: input.startsAt,
    endsAt: input.startsAt,
    pattern: input.pattern,
    count,
    includePast: true,
    limit: count,
  });
  const last = dates[dates.length - 1];
  return Boolean(last?.date && last.date > yearEnd);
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

const LONDON_FORMAT = new Intl.DateTimeFormat("en-GB", {
  timeZone: LONDON,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
});

function londonParts(ms: number): WallParts {
  const out: Record<string, number> = {};
  for (const p of LONDON_FORMAT.formatToParts(ms)) {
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

const WEEKDAY_NUMBER: Record<Extract<RecurrencePattern, { kind: "nth_weekday" }>["weekday"], number> = {
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
  sunday: 7,
};

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

function nthWeekdayOfMonth(
  year: number,
  month: number,
  nth: Extract<RecurrencePattern, { kind: "nth_weekday" }>["nth"],
  weekday: number,
): number {
  if (nth === "last") {
    const last = daysInMonth(year, month);
    return last - ((isoWeekday(year, month, last) - weekday + 7) % 7);
  }
  const first = 1 + ((weekday - isoWeekday(year, month, 1) + 7) % 7);
  const index = { first: 0, second: 1, third: 2, fourth: 3 }[nth];
  return first + 7 * index;
}

const cmpYMD = (a: YMD, b: YMD) => a.y - b.y || a.m - b.m || a.d - b.d;

/**
 * The series' calendar dates in order, never before the start date; callers stop it.
 * A date that does not exist in a month (the 31st of April, 29 February in a common
 * year) is not part of the series: it is skipped, never moved to another day.
 */
function* seriesDates(base: WallParts, pattern: RecurrencePattern): Generator<YMD> {
  const start: YMD = { y: base.year, m: base.month, d: base.day };

  if (pattern.kind === "nth_weekday") {
    const weekday = WEEKDAY_NUMBER[pattern.weekday];
    for (let k = 0; k < MAX_STEPS; k++) {
      const total = base.month - 1 + k;
      const y = base.year + Math.floor(total / 12);
      const m = (total % 12) + 1;
      const date = { y, m, d: nthWeekdayOfMonth(y, m, pattern.nth, weekday) };
      if (cmpYMD(date, start) >= 0) yield date;
    }
    return;
  }

  if (pattern.kind === "day_of_month") {
    const yearly = Boolean(pattern.month);
    for (let k = 0; k < MAX_STEPS; k++) {
      const total = base.month - 1 + k;
      const y = yearly ? base.year + k : base.year + Math.floor(total / 12);
      const m = yearly ? (pattern.month as number) : (total % 12) + 1;
      if (pattern.day > daysInMonth(y, m)) continue;
      const date = { y, m, d: pattern.day };
      if (cmpYMD(date, start) >= 0) yield date;
    }
    return;
  }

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
      if (base.day > daysInMonth(y, m)) continue;
      yield { y, m, d: base.day };
    }
  }
}

/**
 * The dates of a repeating schedule, stepped in UK wall-clock time so a 10:00 class
 * stays at 10:00 across the clock change. This is the one engine for every frequency
 * and knows nothing about edits: those are layered on by occurrence-overrides.ts.
 * `count` is the number of dates in the series (skipped dates still use up a slot);
 * `skip` lists YYYY-MM-DD dates that do not happen. Past dates are left out unless
 * `includePast` is set.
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
  limit?: number;
  includePast?: boolean;
}): Occurrence[] {
  const { pattern } = input;
  const startMs = Date.parse(input.startsAt);
  const endMs = Date.parse(input.endsAt);
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs)) return [];
  const duration = Math.max(endMs - startMs, 0);
  const now = (input.now ?? new Date()).getTime();
  const base = londonParts(startMs);
  const skip = new Set(input.skip ?? []);
  const limit = input.limit ?? MAX_EXPANDED;
  const out: Occurrence[] = [];

  let k = 0;
  for (const date of seriesDates(base, pattern)) {
    if (out.length >= limit) break;
    if (input.count && k >= input.count) break;
    const index = k++;
    const occStart = londonWallToUtc(date.y, date.m, date.d, base.hour, base.minute);
    const key = dateKey(londonParts(occStart));
    if (input.endsOn && key > input.endsOn) break;
    if (skip.has(key)) continue;
    if (!input.includePast && occStart + duration < now) continue;
    out.push({
      id: `${input.idPrefix}-${index}`,
      startsAt: new Date(occStart).toISOString(),
      endsAt: new Date(occStart + duration).toISOString(),
      date: key,
    });
  }
  return out;
}

/** The UTC instant for a UK wall-clock date ("2027-03-14") and time ("10:30"), or null if invalid. */
export function londonWallIso(date: string, time: string): string | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const t = /^(\d{2}):(\d{2})$/.exec(time);
  if (!d || !t) return null;
  const [y, m, day, h, min] = [d[1], d[2], d[3], t[1], t[2]].map(Number);
  if (m < 1 || m > 12 || day < 1 || day > daysInMonth(y, m) || h > 23 || min > 59) return null;
  return new Date(londonWallToUtc(y, m, day, h, min)).toISOString();
}

/** UK wall-clock time of an instant as "HH:MM". */
export function londonTimeOf(iso: string): string | null {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) return null;
  const w = londonParts(ms);
  return `${String(w.hour).padStart(2, "0")}:${String(w.minute).padStart(2, "0")}`;
}

export function londonDateKey(iso: string): string | null {
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? dateKey(londonParts(ms)) : null;
}

export type PatternCheck = { ok: true; pattern: RecurrencePattern } | { ok: false; error: string };

const NTH_VALUES = ["first", "second", "third", "fourth", "last"] as const;
const WEEKDAY_VALUES = Object.keys(WEEKDAY_NUMBER);

/** Checks a repeat rule sent by the form: any frequency, any interval. */
export function parsePattern(value: unknown): PatternCheck {
  const bad = (error: string): PatternCheck => ({ ok: false, error });
  if (!value || typeof value !== "object") return bad("Choose how the activity repeats.");
  const v = value as Record<string, unknown>;
  if (v.kind === "every") {
    const interval = Number(v.interval);
    if (!Number.isInteger(interval) || interval < 1 || interval > 999) {
      return bad("Repeat every must be a whole number, 1 or more.");
    }
    if (v.unit !== "day" && v.unit !== "week" && v.unit !== "month" && v.unit !== "year") {
      return bad("Choose day, week, month or year.");
    }
    const weekdays = v.unit === "week" && Array.isArray(v.weekdays) ? normaliseWeekdays(v.weekdays) : [];
    return {
      ok: true,
      pattern:
        weekdays.length > 0
          ? { kind: "every", interval, unit: v.unit, weekdays }
          : { kind: "every", interval, unit: v.unit },
    };
  }
  if (v.kind === "day_of_month") {
    const day = Number(v.day);
    if (!Number.isInteger(day) || day < 1 || day > 31) return bad("Choose a day of the month from 1 to 31.");
    if (v.month === undefined || v.month === null || v.month === "") {
      return { ok: true, pattern: { kind: "day_of_month", day } };
    }
    const month = Number(v.month);
    if (!Number.isInteger(month) || month < 1 || month > 12) return bad("Choose a month.");
    const longest = month === 2 ? 29 : daysInMonth(2027, month);
    if (day > longest) return bad(`${MONTH_NAMES[month - 1]} has no ${ordinal(day)}.`);
    return { ok: true, pattern: { kind: "day_of_month", day, month } };
  }
  if (v.kind === "nth_weekday") {
    if (!NTH_VALUES.includes(v.nth as (typeof NTH_VALUES)[number])) return bad("Choose first, second, third, fourth or last.");
    if (!WEEKDAY_VALUES.includes(v.weekday as string)) return bad("Choose a weekday.");
    return {
      ok: true,
      pattern: {
        kind: "nth_weekday",
        nth: v.nth as (typeof NTH_VALUES)[number],
        weekday: v.weekday as Extract<RecurrencePattern, { kind: "nth_weekday" }>["weekday"],
      },
    };
  }
  return bad("Choose how the activity repeats.");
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
  pattern?: unknown;
  repeat?: unknown;
  repeatUntil?: unknown;
  repeatCount?: unknown;
  repeatWeekdays?: unknown;
  skipDates?: unknown;
  startsAt?: string | null;
  endsAt?: string | null;
}): RepeatRule {
  let pattern: RecurrencePattern | null;
  if (input.pattern) {
    const checked = parsePattern(input.pattern);
    if (!checked.ok) return checked;
    pattern = checked.pattern;
  } else {
    const option = isRepeatOption(input.repeat) ? input.repeat : "none";
    const weekdays = Array.isArray(input.repeatWeekdays) ? normaliseWeekdays(input.repeatWeekdays) : [];
    pattern = repeatToPattern(option, weekdays);
  }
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
  }
  const yearEnd = defaultRecurrenceEndDate(new Date(start));
  if (endsOn === null || endsOn > yearEnd) endsOn = yearEnd;

  const skip = Array.isArray(input.skipDates)
    ? [...new Set(input.skipDates.filter((d): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d)))].sort()
    : [];
  return { ok: true, pattern, endsOn, count, skip };
}
