import type { OccurrenceChange } from "./occurrence-overrides.ts";
import type { RecurrencePattern } from "./types.ts";

/** What savers care about: when and where. Other edits never prompt a notification. */
export type ChangeSnapshot = {
  startsAt: string | null;
  endsAt: string | null;
  allDay: boolean;
  recurrence: RecurrencePattern | null;
  recurrenceEndsOn: string | null;
  recurrenceCount: number | null;
  recurrenceSkip: string[];
  occurrenceChanges?: OccurrenceChange[];
  locationLabel: string;
  pins: Array<{ label: string; lat: number; lng: number; type: string }>;
};

export type ChangeKind = "time" | "place";

const instant = (v: string | null) => (v ? new Date(v).getTime() : null);
const round = (n: number) => Math.round(n * 1e6) / 1e6;

export function significantChanges(before: ChangeSnapshot, after: ChangeSnapshot): ChangeKind[] {
  const out: ChangeKind[] = [];
  const timeChanged =
    instant(before.startsAt) !== instant(after.startsAt) ||
    instant(before.endsAt) !== instant(after.endsAt) ||
    before.allDay !== after.allDay ||
    JSON.stringify(before.recurrence) !== JSON.stringify(after.recurrence) ||
    (before.recurrenceEndsOn ?? null) !== (after.recurrenceEndsOn ?? null) ||
    (before.recurrenceCount ?? null) !== (after.recurrenceCount ?? null) ||
    JSON.stringify([...before.recurrenceSkip].sort()) !== JSON.stringify([...after.recurrenceSkip].sort()) ||
    JSON.stringify(before.occurrenceChanges ?? []) !== JSON.stringify(after.occurrenceChanges ?? []);
  if (timeChanged) out.push("time");

  const pinKey = (p: ChangeSnapshot["pins"][number]) => `${round(p.lat)},${round(p.lng)},${p.label.trim()},${p.type}`;
  const placeChanged =
    before.locationLabel.trim() !== after.locationLabel.trim() ||
    JSON.stringify(before.pins.map(pinKey)) !== JSON.stringify(after.pins.map(pinKey));
  if (placeChanged) out.push("place");
  return out;
}

export const CHANGE_LABELS: Record<ChangeKind, string> = { time: "the date or time", place: "the location" };

export function describeChanges(kinds: readonly ChangeKind[]): string[] {
  return kinds.map((k) => CHANGE_LABELS[k]);
}

export function savedCountPrompt(count: number): string {
  return `${count} ${count === 1 ? "person" : "people"} saved this activity. Notify them of this change?`;
}
