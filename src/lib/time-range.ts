/** Minutes from midnight helpers for the When timeline (12:00 am → 12:00 am). */

export const TRACK_START = 0;
export const TRACK_END = 24 * 60; // next midnight
export const TIME_STEP = 30;

export const AM_PRESET = { start: 8 * 60, end: 12 * 60 } as const;
export const PM_PRESET = { start: 12 * 60, end: 20 * 60 } as const;
export const OTHER_DAY_DEFAULT = { start: 8 * 60, end: 20 * 60 } as const;

export type TimePreset = "am" | "pm" | null;

export function formatMinutes(total: number): string {
  const clamped = Math.max(0, Math.min(TRACK_END, total));
  if (clamped === TRACK_END) return "12:00 am";
  const hours24 = Math.floor(clamped / 60) % 24;
  const minutes = clamped % 60;
  const period = hours24 >= 12 ? "pm" : "am";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minLabel = minutes === 0 ? "00" : String(minutes).padStart(2, "0");
  return `${hours12}:${minLabel} ${period}`;
}

export function snapMinutes(value: number): number {
  const snapped = Math.round(value / TIME_STEP) * TIME_STEP;
  return Math.max(TRACK_START, Math.min(TRACK_END, snapped));
}

export function presetForRange(
  start: number | null,
  end: number | null,
): TimePreset {
  if (start === null || end === null) return null;
  if (start === AM_PRESET.start && end === AM_PRESET.end) return "am";
  if (start === PM_PRESET.start && end === PM_PRESET.end) return "pm";
  return null;
}

export function minutesFromDate(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

export function defaultTimeForDates(
  dateStart: string | null,
  dateEnd: string | null,
  now = new Date(),
): { startMinutes: number; endMinutes: number; preset: TimePreset } {
  const todayKey = toDateKey(now);
  const includesToday =
    dateStart === todayKey ||
    (dateStart !== null &&
      dateEnd !== null &&
      dateStart <= todayKey &&
      dateEnd >= todayKey) ||
    (dateStart === null && dateEnd === null);

  if (includesToday && (dateStart === todayKey || dateStart === null)) {
    return {
      startMinutes: snapMinutes(minutesFromDate(now)),
      endMinutes: TRACK_END,
      preset: null,
    };
  }

  return {
    startMinutes: OTHER_DAY_DEFAULT.start,
    endMinutes: OTHER_DAY_DEFAULT.end,
    preset: null,
  };
}

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseDateKey(key: string): Date {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDaysKey(key: string, days: number): string {
  const d = parseDateKey(key);
  d.setDate(d.getDate() + days);
  return toDateKey(d);
}

/** Next Sat–Sun pair from a reference date (includes this weekend if still open). */
export function thisWeekendRange(now = new Date()): {
  start: string;
  end: string;
} {
  const day = now.getDay(); // 0 Sun … 6 Sat
  const toSat = day === 6 ? 0 : (6 - day + 7) % 7;
  const sat = new Date(now);
  sat.setHours(0, 0, 0, 0);
  sat.setDate(sat.getDate() + toSat);
  // If Sunday and Saturday already passed this week, jump to next Saturday
  if (day === 0) {
    // today is Sunday — weekend end is today; start was yesterday
    const sun = new Date(now);
    sun.setHours(0, 0, 0, 0);
    const saturday = new Date(sun);
    saturday.setDate(saturday.getDate() - 1);
    return { start: toDateKey(saturday), end: toDateKey(sun) };
  }
  const sun = new Date(sat);
  sun.setDate(sun.getDate() + 1);
  return { start: toDateKey(sat), end: toDateKey(sun) };
}
