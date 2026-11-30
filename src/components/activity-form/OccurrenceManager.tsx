"use client";

import { CalendarPlus, Pencil, RotateCcw, XCircle } from "lucide-react";
import { useMemo, useState } from "react";
import { PlaceSearchInput } from "@/components/places/PlaceSearchInput";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { EnglishDateInput, EnglishTimeInput } from "@/components/ui/english-date-time";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActivityFormData } from "@/lib/activity-form";
import { RECURRING_END_MAX } from "@/lib/activity-spec";
import { expandSchedule, type OccurrenceChange, type OccurrenceDetails } from "@/lib/occurrence-overrides";
import { defaultRecurrenceEndDate, londonDateKey, londonTimeOf, londonWallIso } from "@/lib/recurrence";
import type { Occurrence } from "@/lib/types";

type Props = {
  form: ActivityFormData;
  set: <K extends keyof ActivityFormData>(key: K, value: ActivityFormData[K]) => void;
};

type Scope = "one" | "future" | "all";

const dayFormat = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Europe/London",
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
});
const timeFormat = new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", hour: "2-digit", minute: "2-digit" });

function label(occ: { startsAt: string; endsAt: string }): string {
  const start = new Date(occ.startsAt);
  const end = new Date(occ.endsAt);
  return `${dayFormat.format(start)}, ${timeFormat.format(start)}–${timeFormat.format(end)}`;
}

function dateLabel(key: string): string {
  const [y, m, d] = key.split("-").map(Number);
  return dayFormat.format(new Date(Date.UTC(y, m - 1, d, 12)));
}

function timeToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

type Editing = {
  occurrence: Occurrence;
  scope: Scope;
  date: string;
  startTime: string;
  endTime: string;
  name: string;
  highlights: string;
  notes: string;
  locationLabel: string;
  place: { name: string; lat: number; lng: number; address?: string } | null;
};

/**
 * Manage the dates of a recurring activity one by one. The repeat rule above stays the
 * master; every edit here is stored beside it as an exception, so it survives later changes.
 */
export function OccurrenceManager({ form, set }: Props) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const [extra, setExtra] = useState<{ date: string; startTime: string; endTime: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const startsAt = form.startsAt;
  const endsAt = form.endsAt || (startsAt ? new Date(Date.parse(startsAt) + 2 * 3_600_000).toISOString() : "");

  const occurrences = useMemo(() => {
    if (!startsAt) return [];
    const count = form.repeatCount ? Number(form.repeatCount) : null;
    const yearEnd = defaultRecurrenceEndDate(new Date(startsAt));
    return expandSchedule({
      idPrefix: "preview",
      startsAt,
      endsAt,
      pattern: form.pattern,
      endsOn: form.repeatUntil && form.repeatUntil < yearEnd ? form.repeatUntil : yearEnd,
      count,
      skip: form.skipDates,
      changes: form.occurrenceChanges,
      limit: 500,
    });
  }, [startsAt, endsAt, form.pattern, form.repeatUntil, form.repeatCount, form.skipDates, form.occurrenceChanges]);

  if (!startsAt) {
    return <p className="text-sm text-[#5A6A6B]">Choose the first date and time to see and manage the dates.</p>;
  }

  const changes = form.occurrenceChanges;
  const setChanges = (next: OccurrenceChange[]) => set("occurrenceChanges", next);

  function cancelOccurrence(occ: Occurrence) {
    if (occ.added) {
      setChanges(changes.filter((c) => !(c.kind === "add" && c.id === occ.id)));
    } else if (occ.date && !form.skipDates.includes(occ.date)) {
      set("skipDates", [...form.skipDates, occ.date].sort());
    }
  }

  function startEdit(occ: Occurrence) {
    setError(null);
    setEditing({
      occurrence: occ,
      scope: "one",
      date: occ.date ?? londonDateKey(occ.startsAt) ?? "",
      startTime: londonTimeOf(occ.startsAt) ?? "10:00",
      endTime: londonTimeOf(occ.endsAt) ?? "11:00",
      name: occ.name ?? "",
      highlights: occ.highlights ?? "",
      notes: occ.notes ?? "",
      locationLabel: occ.locationLabel ?? "",
      place: occ.places?.[0] ? { ...occ.places[0] } : null,
    });
  }

  function saveEdit() {
    if (!editing) return;
    const { occurrence: occ, scope } = editing;
    if (timeToMinutes(editing.endTime) <= timeToMinutes(editing.startTime)) {
      setError("The end time must be after the start time.");
      return;
    }
    const details: OccurrenceDetails = {
      ...(editing.name.trim() ? { name: editing.name.trim() } : {}),
      ...(editing.highlights.trim() ? { highlights: editing.highlights.trim() } : {}),
      ...(editing.notes.trim() ? { notes: editing.notes.trim() } : {}),
      ...(editing.locationLabel.trim() ? { locationLabel: editing.locationLabel.trim() } : {}),
      ...(editing.place
        ? { places: [{ name: editing.place.name, type: "entrance" as const, lat: editing.place.lat, lng: editing.place.lng, address: editing.place.address }] }
        : {}),
    };
    const duration = timeToMinutes(editing.endTime) - timeToMinutes(editing.startTime);

    if (scope === "all") {
      const masterDate = londonDateKey(form.startsAt);
      const start = masterDate ? londonWallIso(masterDate, editing.startTime) : null;
      if (!start) return;
      set("startsAt", start);
      set("endsAt", new Date(Date.parse(start) + duration * 60_000).toISOString());
      if (details.name) set("name", details.name);
      if (details.highlights !== undefined) set("highlights", details.highlights);
      if (details.notes !== undefined) set("notes", details.notes);
      if (details.locationLabel) set("locationLabel", details.locationLabel);
    } else if (scope === "future") {
      const next: OccurrenceChange = {
        kind: "future",
        from: occ.date as string,
        startTime: editing.startTime,
        durationMinutes: duration,
        details,
      };
      setChanges([...changes.filter((c) => !(c.kind === "future" && c.from === next.from)), next]);
    } else {
      const startsIso = londonWallIso(editing.date, editing.startTime);
      const endsIso = londonWallIso(editing.date, editing.endTime);
      if (!startsIso || !endsIso) {
        setError("Choose a valid date.");
        return;
      }
      if (occ.added) {
        setChanges(
          changes.map((c) =>
            c.kind === "add" && c.id === occ.id ? { ...c, startsAt: startsIso, endsAt: endsIso, details } : c,
          ),
        );
      } else {
        const next: OccurrenceChange = { kind: "one", date: occ.date as string, startsAt: startsIso, endsAt: endsIso, details };
        setChanges([...changes.filter((c) => !(c.kind === "one" && c.date === next.date)), next]);
      }
    }
    setEditing(null);
  }

  function addExtra() {
    if (!extra) return;
    if (timeToMinutes(extra.endTime) <= timeToMinutes(extra.startTime)) {
      setError("The end time must be after the start time.");
      return;
    }
    const startsIso = londonWallIso(extra.date, extra.startTime);
    const endsIso = londonWallIso(extra.date, extra.endTime);
    if (!startsIso || !endsIso) {
      setError("Choose a valid date.");
      return;
    }
    setChanges([...changes, { kind: "add", id: `extra-${Date.now().toString(36)}`, startsAt: startsIso, endsAt: endsIso }]);
    setExtra(null);
  }

  const startTime = londonTimeOf(startsAt) ?? "10:00";
  const endTime = londonTimeOf(endsAt) ?? "11:00";

  return (
    <div className="space-y-3" data-testid="occurrence-manager">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-[#14383A]">
          Dates{occurrences.length > 0 ? ` (${occurrences.length})` : ""}
        </h4>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setError(null);
            setExtra({ date: londonDateKey(startsAt) ?? "", startTime, endTime });
          }}
        >
          <CalendarPlus /> Add an extra date
        </Button>
      </div>
      <p className="text-xs text-[#6B7C7D]">
        Edit or cancel a single date without changing the rest. Cancelled dates stay cancelled.
      </p>
      {occurrences.length === 0 && <p className="text-sm text-[#5A6A6B]">No upcoming dates with these settings.</p>}
      <ul className="max-h-[28rem] space-y-1.5 overflow-y-auto pr-1" data-testid="occurrence-list">
        {occurrences.map((occ) => (
          <li
            key={occ.id}
            className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E3EEEE] bg-white px-3 py-2"
            data-testid="occurrence-row"
          >
            <span className="min-w-0 flex-1 text-sm text-[#14383A]">
              {label(occ)}
              {occ.locationLabel && <span className="block text-xs text-[#6B7C7D]">{occ.locationLabel}</span>}
            </span>
            {occ.added && <span className="rounded-full bg-[#FFF4EC] px-2 py-0.5 text-xs text-[#B5532A]">Extra date</span>}
            {occ.changed && <span className="rounded-full bg-[#E8F4F4] px-2 py-0.5 text-xs text-[#14383A]">Changed</span>}
            <Button type="button" variant="ghost" size="sm" onClick={() => startEdit(occ)} aria-label={`Edit ${label(occ)}`}>
              <Pencil /> Edit
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => cancelOccurrence(occ)} aria-label={`Cancel ${label(occ)}`}>
              <XCircle className="text-red-600" /> Cancel
            </Button>
          </li>
        ))}
      </ul>

      {form.skipDates.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-sm font-medium">Cancelled dates</p>
          <ul className="flex flex-wrap gap-2">
            {form.skipDates.map((d) => (
              <li key={d} className="inline-flex items-center gap-1 rounded-full bg-[#F0F7F7] px-3 py-1 text-sm">
                <span className="line-through">{dateLabel(d)}</span>
                <button
                  type="button"
                  aria-label={`Restore ${dateLabel(d)}`}
                  onClick={() => set("skipDates", form.skipDates.filter((x) => x !== d))}
                  className="text-[#167C80]"
                >
                  <RotateCcw className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit dates</DialogTitle>
            <DialogDescription>{editing ? label(editing.occurrence) : ""}</DialogDescription>
          </DialogHeader>
          {editing && (
            <div className="space-y-3">
              <fieldset className="space-y-1.5">
                <legend className="text-sm font-medium">Apply to</legend>
                {(
                  [
                    ["one", "This occurrence only"],
                    ["future", "This and future occurrences"],
                    ["all", "All occurrences"],
                  ] as const
                )
                  .filter(([id]) => !(editing.occurrence.added && id !== "one"))
                  .map(([id, text]) => (
                    <label key={id} className="flex items-center gap-2 text-sm">
                      <input
                        type="radio"
                        name="edit-scope"
                        className="accent-[#167C80]"
                        checked={editing.scope === id}
                        onChange={() => setEditing({ ...editing, scope: id })}
                      />
                      {text}
                    </label>
                  ))}
              </fieldset>
              <div className="grid gap-3 sm:grid-cols-3">
                {editing.scope === "one" && (
                  <div className="space-y-1.5">
                    <Label htmlFor="edit-date">Date</Label>
                    <EnglishDateInput id="edit-date" aria-label="Date" max={RECURRING_END_MAX} value={editing.date} onChange={(v) => setEditing({ ...editing, date: v })} />
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label htmlFor="edit-start">Start time</Label>
                  <EnglishTimeInput id="edit-start" aria-label="Start time" value={editing.startTime} onChange={(v) => setEditing({ ...editing, startTime: v })} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="edit-end">End time</Label>
                  <EnglishTimeInput id="edit-end" aria-label="End time" value={editing.endTime} onChange={(v) => setEditing({ ...editing, endTime: v })} />
                </div>
              </div>
              <p className="text-xs text-[#6B7C7D]">Leave the details below blank to keep the usual ones.</p>
              <Input value={editing.name} maxLength={80} placeholder="Title for this date" aria-label="Title for this date" onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="h-10 rounded-lg" />
              <Input value={editing.highlights} maxLength={100} placeholder="Highlights for this date" aria-label="Highlights for this date" onChange={(e) => setEditing({ ...editing, highlights: e.target.value })} className="h-10 rounded-lg" />
              <PlaceSearchInput
                value={editing.locationLabel}
                onChange={(v) => setEditing({ ...editing, locationLabel: v, place: null })}
                onSelect={(p) =>
                  setEditing((cur) =>
                    cur ? { ...cur, locationLabel: p.label, place: { name: p.label, lat: p.lat, lng: p.lng, address: p.address } } : cur,
                  )
                }
                placeholder="A different place for this date"
                aria-label="A different place for this date"
                inputClassName="h-10 rounded-lg"
              />
              <Input value={editing.notes} maxLength={1000} placeholder="A note for this date" aria-label="A note for this date" onChange={(e) => setEditing({ ...editing, notes: e.target.value })} className="h-10 rounded-lg" />
              {error && <p className="text-sm text-red-600">{error}</p>}
            </div>
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="button" onClick={saveEdit}>
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={extra !== null} onOpenChange={(open) => !open && setExtra(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Add an extra date</DialogTitle>
            <DialogDescription>It sits outside the repeat rule and is managed on its own.</DialogDescription>
          </DialogHeader>
          {extra && (
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="extra-date">Date</Label>
                <EnglishDateInput id="extra-date" aria-label="Date" max={RECURRING_END_MAX} value={extra.date} onChange={(v) => setExtra({ ...extra, date: v })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="extra-start">Start time</Label>
                <EnglishTimeInput id="extra-start" aria-label="Start time" value={extra.startTime} onChange={(v) => setExtra({ ...extra, startTime: v })} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="extra-end">End time</Label>
                <EnglishTimeInput id="extra-end" aria-label="End time" value={extra.endTime} onChange={(v) => setExtra({ ...extra, endTime: v })} />
              </div>
            </div>
          )}
          {error && <p className="text-sm text-red-600">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setExtra(null)}>
              Cancel
            </Button>
            <Button type="button" onClick={addExtra} disabled={!extra?.date}>
              Add date
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
