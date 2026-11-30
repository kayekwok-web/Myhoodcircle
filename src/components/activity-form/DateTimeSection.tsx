"use client";

import { useState } from "react";
import { OccurrenceManager } from "@/components/activity-form/OccurrenceManager";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DEFAULT_PATTERN, isoToLocalInput, type ActivityFormData } from "@/lib/activity-form";
import { REPEAT_YEAR_END_TIP } from "@/lib/activity-spec";
import { MONTH_NAMES, formatRecurrence, londonDateKey, normaliseWeekdays, repeatRunsPastYearEnd } from "@/lib/recurrence";
import type { RecurrencePattern } from "@/lib/types";
import { cn } from "@/lib/utils";

const WEEKDAYS = [
  { n: 1, label: "Mon" },
  { n: 2, label: "Tue" },
  { n: 3, label: "Wed" },
  { n: 4, label: "Thu" },
  { n: 5, label: "Fri" },
  { n: 6, label: "Sat" },
  { n: 7, label: "Sun" },
];
const WEEKDAY_IDS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
const NTH = [
  { id: "first", label: "first" },
  { id: "second", label: "second" },
  { id: "third", label: "third" },
  { id: "fourth", label: "fourth" },
  { id: "last", label: "last" },
] as const;

export const SINGLE_HELPER =
  "For a one-off activity on a single day, or a continuous multi-day activity like a weekend camp.";
export const RECURRING_HELPER =
  "For activities that repeat on a regular schedule (e.g. a weekend Christmas market or Wednesday football classes).";

function toIso(local: string): string {
  if (!local) return "";
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}

type Props = {
  form: ActivityFormData;
  set: <K extends keyof ActivityFormData>(key: K, value: ActivityFormData[K]) => void;
  /** Whether the end time is required (publishing a one-off activity). */
  showErrors?: boolean;
};

const selectClass = "h-10 rounded-lg border border-input bg-background px-2 text-sm";
const numberClass = "h-10 w-20 rounded-lg";

/**
 * Date & time. A single activity has a start and an end; a recurring one has a master
 * schedule (every n days/weeks/months/years, a date of the month, or the nth weekday) and
 * its dates can then be edited, cancelled or added one at a time.
 */
export function DateTimeSection({ form, set, showErrors = false }: Props) {
  const [until, setUntil] = useState<"date" | "count">(form.repeatCount ? "count" : "date");

  const startLocal = isoToLocalInput(form.startsAt);
  const endLocal = isoToLocalInput(form.endsAt);
  const recurring = form.schedule === "recurring";
  const pattern = form.pattern;
  const startDate = londonDateKey(form.startsAt);

  function nextYearEndFor(dateKey: string | null) {
    const year = Number((dateKey ?? new Date().toISOString().slice(0, 10)).slice(0, 4));
    return `${year + 1}-12-31`;
  }
  const defaultRepeatUntil = nextYearEndFor(startDate);

  function patchPattern(next: RecurrencePattern) {
    set("pattern", next);
  }

  function patternFor<K extends RecurrencePattern["kind"]>(kind: K): Extract<RecurrencePattern, { kind: K }> {
    if (pattern.kind === kind) return pattern as Extract<RecurrencePattern, { kind: K }>;
    if (kind === "every") return DEFAULT_PATTERN as Extract<RecurrencePattern, { kind: K }>;
    if (kind === "day_of_month") {
      return { kind: "day_of_month", day: startDate ? Number(startDate.slice(8)) : 1 } as Extract<RecurrencePattern, { kind: K }>;
    }
    return { kind: "nth_weekday", nth: "first", weekday: "saturday" } as Extract<RecurrencePattern, { kind: K }>;
  }

  function chooseKind(kind: RecurrencePattern["kind"]) {
    if (kind === pattern.kind) return;
    patchPattern(patternFor(kind));
  }

  function toggleWeekday(n: number) {
    if (pattern.kind !== "every") return;
    const current = pattern.weekdays ?? [];
    const next = normaliseWeekdays(current.includes(n) ? current.filter((d) => d !== n) : [...current, n]);
    patchPattern({ ...pattern, weekdays: next.length ? next : undefined });
  }

  const pastYearEnd =
    recurring &&
    Boolean(form.startsAt) &&
    repeatRunsPastYearEnd({
      startsAt: form.startsAt,
      pattern,
      repeatUntil: form.repeatUntil,
      repeatCount: form.repeatCount,
    });
  const startMissing = showErrors && !form.startsAt;
  const endMissing = showErrors && !recurring && !form.endsAt;
  const endBeforeStart = Boolean(form.startsAt && form.endsAt && Date.parse(form.endsAt) <= Date.parse(form.startsAt));

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Activity type">
        {(
          [
            ["single", "Single activity", SINGLE_HELPER],
            ["recurring", "Recurring activities", RECURRING_HELPER],
          ] as const
        ).map(([id, title, helper]) => (
          <label
            key={id}
            className={cn(
              "flex cursor-pointer gap-3 rounded-xl border p-3",
              form.schedule === id ? "border-[#167C80] bg-[#F0F7F7]" : "border-[#D7E4E5] bg-white",
            )}
          >
            <input
              type="radio"
              name="schedule-kind"
              className="mt-1 accent-[#167C80]"
              checked={form.schedule === id}
              onChange={() => {
                set("schedule", id);
                if (id === "recurring" && until === "date" && !form.repeatUntil) set("repeatUntil", defaultRepeatUntil);
              }}
            />
            <span>
              <span className="block text-sm font-semibold text-[#14383A]">{title}</span>
              <span className="block text-xs text-[#5A6A6B]">{helper}</span>
            </span>
          </label>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="starts-at">
            {recurring ? "First date: " : ""}
            Start
          </Label>
          <Input
            id="starts-at"
            type="datetime-local"
            value={startLocal}
            onChange={(e) => {
              const next = toIso(e.target.value);
              if (recurring && until === "date" && form.repeatUntil === defaultRepeatUntil && next) {
                const nextKey = londonDateKey(next);
                if (nextKey) set("repeatUntil", nextYearEndFor(nextKey));
              }
              set("startsAt", next);
            }}
            aria-invalid={startMissing || undefined}
            className="h-11 rounded-xl"
          />
          {startMissing && <p className="text-xs text-red-600">Please choose a start date and time.</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="ends-at">
            End
            {recurring && " (optional)"}
          </Label>
          <Input
            id="ends-at"
            type="datetime-local"
            value={endLocal}
            onChange={(e) => set("endsAt", toIso(e.target.value))}
            aria-invalid={endMissing || endBeforeStart}
            className="h-11 rounded-xl"
          />
          {endMissing && <p className="text-xs text-red-600">Please choose an end date and time.</p>}
          {endBeforeStart && <p className="text-xs text-red-600">The end must be later than the start.</p>}
          {recurring && (
            <p className="text-xs text-[#6B7C7D]">For a repeating activity, the end sets how long each date lasts.</p>
          )}
        </div>
      </div>

      {recurring && (
        <div className="space-y-4 rounded-2xl border border-[#E3EEEE] bg-[#FAFCFC] p-3 sm:p-4" data-testid="master-schedule">
          <fieldset className="space-y-3">
            <legend className="text-sm font-semibold text-[#14383A]">Master schedule</legend>

            <label
              className="flex flex-wrap items-center gap-2 rounded-lg text-sm"
              onFocusCapture={() => chooseKind("every")}
              onPointerDownCapture={() => chooseKind("every")}
            >
              <input
                type="radio"
                name="pattern-kind"
                className="accent-[#167C80]"
                checked={pattern.kind === "every"}
                onChange={() => chooseKind("every")}
              />
              Every
              <Input
                type="number"
                min={1}
                inputMode="numeric"
                aria-label="Repeat every"
                value={pattern.kind === "every" ? pattern.interval : 1}
                onChange={(e) =>
                  patchPattern({
                    ...patternFor("every"),
                    interval: Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1),
                  })
                }
                className={numberClass}
              />
              <select
                aria-label="Repeat unit"
                value={pattern.kind === "every" ? pattern.unit : "week"}
                onChange={(e) =>
                  patchPattern({
                    kind: "every",
                    interval: patternFor("every").interval,
                    unit: e.target.value as "day" | "week" | "month" | "year",
                  })
                }
                className={selectClass}
              >
                <option value="day">day(s)</option>
                <option value="week">week(s)</option>
                <option value="month">month(s)</option>
                <option value="year">year(s)</option>
              </select>
            </label>

            {pattern.kind === "every" && pattern.unit === "week" && (
              <div className="ml-6 space-y-1.5">
                <div className="flex flex-wrap gap-2">
                  {WEEKDAYS.map((d) => (
                    <button
                      key={d.n}
                      type="button"
                      aria-pressed={pattern.weekdays?.includes(d.n) ?? false}
                      onClick={() => toggleWeekday(d.n)}
                      className={cn(
                        "min-h-9 min-w-12 rounded-full border px-3 text-sm",
                        pattern.weekdays?.includes(d.n)
                          ? "border-[#167C80] bg-[#E8F4F4] font-medium text-[#14383A]"
                          : "border-[#D7E4E5] bg-white",
                      )}
                    >
                      {d.label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[#6B7C7D]">On these days (optional). Leave empty to use the start date’s weekday.</p>
              </div>
            )}

            <label
              className="flex flex-wrap items-center gap-2 rounded-lg text-sm"
              onFocusCapture={() => chooseKind("day_of_month")}
              onPointerDownCapture={() => chooseKind("day_of_month")}
            >
              <input
                type="radio"
                name="pattern-kind"
                className="accent-[#167C80]"
                checked={pattern.kind === "day_of_month"}
                onChange={() => chooseKind("day_of_month")}
              />
              On the
              <select
                aria-label="Day of the month"
                value={pattern.kind === "day_of_month" ? pattern.day : 1}
                onChange={(e) => patchPattern({ ...patternFor("day_of_month"), day: Number(e.target.value) })}
                className={selectClass}
              >
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              of every
              <select
                aria-label="Month or year"
                value={pattern.kind === "day_of_month" && pattern.month ? "year" : "month"}
                onChange={(e) => {
                  const dom = patternFor("day_of_month");
                  patchPattern({
                    kind: "day_of_month",
                    day: dom.day,
                    ...(e.target.value === "year" ? { month: dom.month ?? Number(startDate?.slice(5, 7) ?? 1) } : {}),
                  });
                }}
                className={selectClass}
              >
                <option value="month">month</option>
                <option value="year">year</option>
              </select>
              {pattern.kind === "day_of_month" && pattern.month && (
                <select
                  aria-label="Month"
                  value={pattern.month}
                  onChange={(e) => patchPattern({ ...pattern, month: Number(e.target.value) })}
                  className={selectClass}
                >
                  {MONTH_NAMES.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </select>
              )}
            </label>
            {pattern.kind === "day_of_month" && pattern.day > 28 && (
              <p className="ml-6 text-xs text-[#6B7C7D]">
                Months without a {pattern.day}th are skipped, never moved to another day.
              </p>
            )}

            <label
              className="flex flex-wrap items-center gap-2 rounded-lg text-sm"
              onFocusCapture={() => chooseKind("nth_weekday")}
              onPointerDownCapture={() => chooseKind("nth_weekday")}
            >
              <input
                type="radio"
                name="pattern-kind"
                className="accent-[#167C80]"
                checked={pattern.kind === "nth_weekday"}
                onChange={() => chooseKind("nth_weekday")}
              />
              On the
              <select
                aria-label="Which week"
                value={pattern.kind === "nth_weekday" ? pattern.nth : "first"}
                onChange={(e) =>
                  patchPattern({ ...patternFor("nth_weekday"), nth: e.target.value as (typeof NTH)[number]["id"] })
                }
                className={selectClass}
              >
                {NTH.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Weekday"
                value={pattern.kind === "nth_weekday" ? pattern.weekday : "saturday"}
                onChange={(e) =>
                  patchPattern({ ...patternFor("nth_weekday"), weekday: e.target.value as (typeof WEEKDAY_IDS)[number] })
                }
                className={selectClass}
              >
                {WEEKDAY_IDS.map((w) => (
                  <option key={w} value={w}>
                    {w[0].toUpperCase() + w.slice(1)}
                  </option>
                ))}
              </select>
              of every month
            </label>
            <p className="text-sm font-medium text-[#14383A]" data-testid="pattern-summary">
              {formatRecurrence(pattern)}
            </p>
          </fieldset>

          <fieldset className="space-y-2">
            <legend className="text-sm font-medium">Ends</legend>
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="until-kind"
                  className="accent-[#167C80]"
                  checked={until === "date"}
                  onChange={() => {
                    setUntil("date");
                    set("repeatCount", "");
                    if (!form.repeatUntil) set("repeatUntil", defaultRepeatUntil);
                  }}
                />
                On a date
              </label>
              <label className="flex items-center gap-2">
                <input
                  type="radio"
                  name="until-kind"
                  className="accent-[#167C80]"
                  checked={until === "count"}
                  onChange={() => {
                    setUntil("count");
                    set("repeatUntil", "");
                  }}
                />
                After a number of times
              </label>
            </div>
            {until === "date" ? (
              <Input
                type="date"
                aria-label="Repeat until"
                value={form.repeatUntil}
                onChange={(e) => set("repeatUntil", e.target.value)}
                className="h-11 rounded-xl sm:w-60"
              />
            ) : (
              <Input
                type="number"
                min={1}
                inputMode="numeric"
                aria-label="Number of times"
                value={form.repeatCount}
                onChange={(e) => set("repeatCount", e.target.value.replace(/\D/g, ""))}
                className="h-11 rounded-xl sm:w-40"
              />
            )}
            <p className="text-xs text-[#6B7C7D]">Leave blank and we will keep it going for the rest of the year.</p>
            {pastYearEnd && (
              <p className="text-sm text-[#5A6A6B]" data-testid="repeat-year-end-tip">
                💡 {REPEAT_YEAR_END_TIP}
              </p>
            )}
          </fieldset>

          <OccurrenceManager form={form} set={set} />
        </div>
      )}
    </div>
  );
}
