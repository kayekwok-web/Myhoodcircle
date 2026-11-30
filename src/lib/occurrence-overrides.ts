import { isPointType } from "./activity-spec.ts";
import {
  expandOccurrences,
  londonDateKey,
  londonTimeOf,
  londonWallIso,
} from "./recurrence.ts";
import type { Occurrence, Place, RecurrencePattern } from "./types.ts";

/**
 * Changes to single dates of a repeating activity. The master schedule (pattern, start,
 * end, skipped dates) stays the single source of truth; everything here is stored beside
 * it as an exception, so regenerating the schedule never loses or duplicates an edit.
 *
 * - "one": this date only (time and/or details).
 * - "future": this date and every later one (new clock time and/or details).
 * - "add": an extra date outside the pattern, independent of the schedule.
 *
 * Cancelling a pattern date is the master's `skip` list, so a cancelled date never comes back.
 */

export type OccurrenceDetails = {
  name?: string;
  description?: string;
  notes?: string;
  highlights?: string;
  locationLabel?: string;
  places?: Omit<Place, "id">[];
};

export type OccurrenceChange =
  | { kind: "one"; date: string; startsAt?: string; endsAt?: string; details?: OccurrenceDetails }
  | { kind: "future"; from: string; startTime?: string; durationMinutes?: number; details?: OccurrenceDetails }
  | { kind: "add"; id: string; startsAt: string; endsAt: string; details?: OccurrenceDetails };

export const MAX_CHANGES = 500;
const HARD_LIMIT = 500;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}$/;

const TEXT_LIMITS = {
  name: 80,
  description: 2000,
  notes: 1000,
  highlights: 100,
  locationLabel: 200,
} as const;

function cleanDetails(value: unknown): OccurrenceDetails | undefined {
  if (!value || typeof value !== "object") return undefined;
  const v = value as Record<string, unknown>;
  const out: OccurrenceDetails = {};
  for (const [key, max] of Object.entries(TEXT_LIMITS)) {
    const raw = v[key];
    if (typeof raw === "string") {
      (out as Record<string, string>)[key] = raw.trim().slice(0, max);
    }
  }
  if (Array.isArray(v.places)) {
    out.places = v.places.slice(0, 50).flatMap((p) => {
      if (!p || typeof p !== "object") return [];
      const r = p as Record<string, unknown>;
      const lat = Number(r.lat);
      const lng = Number(r.lng);
      const name = typeof r.name === "string" ? r.name.trim().slice(0, 120) : "";
      if (!name || !Number.isFinite(lat) || !Number.isFinite(lng)) return [];
      return [
        {
          name,
          type: isPointType(r.type) ? r.type : "other",
          lat,
          lng,
          address: typeof r.address === "string" ? r.address.trim().slice(0, 300) : undefined,
          note: typeof r.note === "string" ? r.note.trim().slice(0, 400) : undefined,
        },
      ];
    });
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

export type ParsedChanges = { ok: true; changes: OccurrenceChange[] } | { ok: false; error: string };

export function parseOccurrenceChanges(input: unknown): ParsedChanges {
  if (input === undefined || input === null) return { ok: true, changes: [] };
  if (!Array.isArray(input)) return { ok: false, error: "Date changes are not valid." };
  if (input.length > MAX_CHANGES) return { ok: false, error: "That is too many date changes." };
  const changes: OccurrenceChange[] = [];
  const seenOne = new Set<string>();
  const seenFuture = new Set<string>();
  const seenAdd = new Set<string>();
  for (const raw of input) {
    if (!raw || typeof raw !== "object") return { ok: false, error: "Date changes are not valid." };
    const c = raw as Record<string, unknown>;
    const details = cleanDetails(c.details);
    if (c.kind === "one") {
      if (typeof c.date !== "string" || !DATE_RE.test(c.date)) return { ok: false, error: "A changed date is not valid." };
      const startsAt = typeof c.startsAt === "string" && c.startsAt ? c.startsAt : undefined;
      const endsAt = typeof c.endsAt === "string" && c.endsAt ? c.endsAt : undefined;
      if (startsAt && !Number.isFinite(Date.parse(startsAt))) return { ok: false, error: "A changed start time is not valid." };
      if (endsAt && !Number.isFinite(Date.parse(endsAt))) return { ok: false, error: "A changed end time is not valid." };
      if (startsAt && endsAt && Date.parse(endsAt) < Date.parse(startsAt)) {
        return { ok: false, error: "The end time must be after the start time." };
      }
      if (seenOne.has(c.date)) continue;
      seenOne.add(c.date);
      changes.push({
        kind: "one",
        date: c.date,
        startsAt: startsAt ? new Date(Date.parse(startsAt)).toISOString() : undefined,
        endsAt: endsAt ? new Date(Date.parse(endsAt)).toISOString() : undefined,
        details,
      });
    } else if (c.kind === "future") {
      if (typeof c.from !== "string" || !DATE_RE.test(c.from)) return { ok: false, error: "A changed date is not valid." };
      const startTime = typeof c.startTime === "string" && c.startTime ? c.startTime : undefined;
      if (startTime && !TIME_RE.test(startTime)) return { ok: false, error: "A changed start time is not valid." };
      const minutes = c.durationMinutes === undefined || c.durationMinutes === null ? undefined : Number(c.durationMinutes);
      if (minutes !== undefined && (!Number.isInteger(minutes) || minutes < 0)) {
        return { ok: false, error: "A changed length is not valid." };
      }
      if (seenFuture.has(c.from)) continue;
      seenFuture.add(c.from);
      changes.push({ kind: "future", from: c.from, startTime, durationMinutes: minutes, details });
    } else if (c.kind === "add") {
      const startsAt = typeof c.startsAt === "string" ? c.startsAt : "";
      const endsAt = typeof c.endsAt === "string" && c.endsAt ? c.endsAt : startsAt;
      if (!Number.isFinite(Date.parse(startsAt)) || !Number.isFinite(Date.parse(endsAt))) {
        return { ok: false, error: "An extra date is not valid." };
      }
      if (Date.parse(endsAt) < Date.parse(startsAt)) return { ok: false, error: "The end time must be after the start time." };
      const key = new Date(Date.parse(startsAt)).toISOString();
      if (seenAdd.has(key)) continue;
      seenAdd.add(key);
      const id = typeof c.id === "string" && /^[\w-]{1,60}$/.test(c.id) ? c.id : `extra-${changes.length}`;
      changes.push({ kind: "add", id, startsAt, endsAt, details });
    } else {
      return { ok: false, error: "Date changes are not valid." };
    }
  }
  return { ok: true, changes };
}

function mergeDetails(target: Occurrence, details: OccurrenceDetails | undefined, idBase: string): Occurrence {
  if (!details) return target;
  const next = { ...target };
  for (const key of ["name", "description", "notes", "highlights", "locationLabel"] as const) {
    if (details[key] !== undefined && details[key] !== "") next[key] = details[key];
  }
  if (details.places && details.places.length > 0) {
    next.places = details.places.map((p, i) => ({ ...p, id: `${idBase}-p${i}`, primary: i === 0 }));
  }
  return next;
}

/** Applies stored changes to the master schedule's own dates. */
export function applyOccurrenceChanges(base: Occurrence[], changes: readonly OccurrenceChange[]): Occurrence[] {
  const futures = changes
    .filter((c): c is Extract<OccurrenceChange, { kind: "future" }> => c.kind === "future")
    .sort((a, b) => a.from.localeCompare(b.from));
  const ones = new Map(
    changes
      .filter((c): c is Extract<OccurrenceChange, { kind: "one" }> => c.kind === "one")
      .map((c) => [c.date, c]),
  );

  const out = base.map((original) => {
    const date = original.date ?? londonDateKey(original.startsAt);
    if (!date) return original;
    let occ: Occurrence = { ...original, date };
    const duration = Date.parse(original.endsAt) - Date.parse(original.startsAt);
    for (const f of futures) {
      if (f.from > date) break;
      if (f.startTime || f.durationMinutes !== undefined) {
        const time = f.startTime ?? londonTimeOf(original.startsAt);
        const startsAt = time ? londonWallIso(date, time) : null;
        if (startsAt) {
          const length = f.durationMinutes !== undefined ? f.durationMinutes * 60_000 : duration;
          occ = {
            ...occ,
            startsAt,
            endsAt: new Date(Date.parse(startsAt) + length).toISOString(),
          };
        }
      }
      occ = mergeDetails({ ...occ, changed: true }, f.details, occ.id);
    }
    const one = ones.get(date);
    if (one) {
      occ = { ...occ, changed: true };
      if (one.startsAt) {
        const length = Date.parse(occ.endsAt) - Date.parse(occ.startsAt);
        occ = {
          ...occ,
          startsAt: new Date(Date.parse(one.startsAt)).toISOString(),
          endsAt: new Date(Date.parse(one.endsAt ?? one.startsAt) + (one.endsAt ? 0 : length)).toISOString(),
        };
      } else if (one.endsAt) {
        occ = { ...occ, endsAt: new Date(Date.parse(one.endsAt)).toISOString() };
      }
      occ = mergeDetails(occ, one.details, occ.id);
    }
    return occ;
  });

  const taken = new Set(out.map((o) => Date.parse(o.startsAt)));
  for (const c of changes) {
    if (c.kind !== "add") continue;
    const start = Date.parse(c.startsAt);
    if (taken.has(start)) continue;
    taken.add(start);
    out.push(
      mergeDetails(
        {
          id: c.id,
          startsAt: new Date(start).toISOString(),
          endsAt: new Date(Date.parse(c.endsAt)).toISOString(),
          date: londonDateKey(c.startsAt) ?? undefined,
          added: true,
        },
        c.details,
        c.id,
      ),
    );
  }
  return out.sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
}

/**
 * Every date of an activity: the master schedule (or the single date), its skips and
 * the stored changes. A single activity is a schedule of one date.
 */
export function expandSchedule(input: {
  idPrefix: string;
  startsAt: string;
  endsAt: string;
  pattern?: RecurrencePattern | null;
  endsOn?: string | null;
  count?: number | null;
  skip?: readonly string[];
  changes?: readonly OccurrenceChange[];
  now?: Date;
  limit?: number;
  includePast?: boolean;
}): Occurrence[] {
  const limit = input.limit ?? 8;
  const now = (input.now ?? new Date()).getTime();
  const changes = input.changes ?? [];
  const base = input.pattern
    ? expandOccurrences({
        idPrefix: input.idPrefix,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        pattern: input.pattern,
        endsOn: input.endsOn,
        count: input.count,
        skip: input.skip,
        now: input.now,
        includePast: input.includePast,
        limit: Math.min(limit + changes.length + 1, HARD_LIMIT),
      })
    : [
        {
          id: `${input.idPrefix}-0`,
          startsAt: input.startsAt,
          endsAt: input.endsAt,
          date: londonDateKey(input.startsAt) ?? undefined,
        },
      ];
  const merged = applyOccurrenceChanges(base, changes);
  const visible = input.includePast ? merged : merged.filter((o) => Date.parse(o.endsAt) >= now);
  return visible.slice(0, limit);
}
