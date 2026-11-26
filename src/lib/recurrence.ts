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

export type RepeatOption = "none" | "weekly" | "fortnightly" | "monthly";

export const REPEAT_LABELS: Record<RepeatOption, string> = {
  none: "Does not repeat",
  weekly: "Every week",
  fortnightly: "Every 2 weeks",
  monthly: "Every month",
};

export function repeatToPattern(option: RepeatOption): RecurrencePattern | null {
  if (option === "weekly") return { kind: "every", interval: 1, unit: "week" };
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
  if (pattern.unit === "week" && pattern.interval === 1) return "weekly";
  if (pattern.unit === "week" && pattern.interval === 2) return "fortnightly";
  if (pattern.unit === "month" && pattern.interval === 1) return "monthly";
  return "none";
}

export function isRepeatOption(value: unknown): value is RepeatOption {
  return (
    value === "none" ||
    value === "weekly" ||
    value === "fortnightly" ||
    value === "monthly"
  );
}

const LONDON = "Europe/London";
const MAX_EXPANDED = 8;
const MAX_STEPS = 400;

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

/**
 * Upcoming occurrences for a weekly / fortnightly / monthly rule, stepped in UK
 * wall-clock time so a 10:00 class stays at 10:00 across the clock change.
 */
export function expandOccurrences(input: {
  idPrefix: string;
  startsAt: string;
  endsAt: string;
  pattern: RecurrencePattern;
  endsOn?: string | null;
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
  const out: Occurrence[] = [];

  for (let k = 0; k < MAX_STEPS && out.length < MAX_EXPANDED; k++) {
    let y = base.year;
    let m = base.month;
    let d = base.day;
    if (pattern.unit === "week" || pattern.unit === "day") {
      const step = pattern.unit === "week" ? 7 : 1;
      const dt = new Date(Date.UTC(y, m - 1, d + step * pattern.interval * k));
      y = dt.getUTCFullYear();
      m = dt.getUTCMonth() + 1;
      d = dt.getUTCDate();
    } else {
      const total = base.month - 1 + pattern.interval * k * (pattern.unit === "year" ? 12 : 1);
      y = base.year + Math.floor(total / 12);
      m = (total % 12) + 1;
      d = Math.min(base.day, new Date(Date.UTC(y, m, 0)).getUTCDate());
    }
    const occStart = londonWallToUtc(y, m, d, base.hour, base.minute);
    if (input.endsOn && dateKey(londonParts(occStart)) > input.endsOn) break;
    if (occStart + duration < now) continue;
    out.push({
      id: `${input.idPrefix}-${k}`,
      startsAt: new Date(occStart).toISOString(),
      endsAt: new Date(occStart + duration).toISOString(),
    });
  }
  return out;
}

/** Validates the organiser's repeat choice; returns the rule to store (or null). */
export function resolveRepeatInput(input: {
  repeat?: unknown;
  repeatUntil?: unknown;
  startsAt?: string | null;
  endsAt?: string | null;
}):
  | { ok: true; pattern: RecurrencePattern | null; endsOn: string | null }
  | { ok: false; error: string } {
  const option = isRepeatOption(input.repeat) ? input.repeat : "none";
  const pattern = repeatToPattern(option);
  if (!pattern) return { ok: true, pattern: null, endsOn: null };
  if (!input.startsAt || !input.endsAt) {
    return { ok: false, error: "Add a start and end time to repeat an activity." };
  }
  const start = Date.parse(input.startsAt);
  const end = Date.parse(input.endsAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) {
    return { ok: false, error: "End time must be after the start time." };
  }
  const startKey = dateKey(londonParts(start));
  let endsOn = defaultRecurrenceEndDate(new Date(start));
  if (typeof input.repeatUntil === "string" && input.repeatUntil.trim()) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.repeatUntil)) {
      return { ok: false, error: "Repeat-until date is not valid." };
    }
    endsOn = input.repeatUntil;
  }
  if (endsOn < startKey) {
    return { ok: false, error: "Repeat-until date must be after the first date." };
  }
  const limit = new Date(start);
  limit.setUTCFullYear(limit.getUTCFullYear() + 2);
  if (endsOn > dateKey(londonParts(limit.getTime()))) {
    return { ok: false, error: "Repeat for at most 2 years." };
  }
  return { ok: true, pattern, endsOn };
}
