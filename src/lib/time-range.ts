/** Minutes from midnight helpers for the When timeline. */

export const TRACK_START = 6 * 60; // 6:00 am
export const TRACK_END = 22 * 60; // 10:00 pm
export const TIME_STEP = 30;

export const AM_PRESET = { start: 8 * 60, end: 12 * 60 } as const;
export const PM_PRESET = { start: 12 * 60, end: 20 * 60 } as const;

export type TimePreset = "am" | "pm" | null;

export function formatMinutes(total: number): string {
  const clamped = Math.max(0, Math.min(24 * 60, total));
  const hours24 = Math.floor(clamped / 60) % 24;
  const minutes = clamped % 60;
  const period = hours24 >= 12 ? "pm" : "am";
  const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
  const minLabel = minutes === 0 ? "00" : String(minutes).padStart(2, "0");
  return `${hours12}:${minLabel} ${period}`;
}

export function snapMinutes(value: number): number {
  const snapped =
    Math.round((value - TRACK_START) / TIME_STEP) * TIME_STEP + TRACK_START;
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
