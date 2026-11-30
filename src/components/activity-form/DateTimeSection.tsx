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

  function setAllDay(value: boolean) {
    set("allDay", value);
    if (value && form.startsAt) {
      set("startsAt", toIso(`${startLocal.slice(0, 10)}T00:00`));
      if (form.endsAt) set("endsAt", toIso(`${endLocal.slice(0, 10)}T23:59`));
    }
  }

  function patchPattern(next: RecurrencePattern) {
    set("pattern", next);
  }

  function chooseKind(kind: RecurrencePattern["kind"]) {
    if (kind === pattern.kind) return;
    if (kind === "every") patchPattern(DEFAULT_PATTERN);
    else if (kind === "day_of_month") {
      patchPattern({ kind: "day_of_month", day: startDate ? Number(startDate.slice(8)) : 1 });
    } else patchPattern({ kind: "nth_weekday", nth: "first", weekday: "saturday" });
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
              onChange={() => set("schedule", id)}
            />
            <span>
              <span className="block text-sm font-semibold text-[#14383A]">{title}</span>
              <span className="block text-xs text-[#5A6A6B]">{helper}</span>
            </span>
          </label>
        ))}
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-[#167C80]"
          checked={form.allDay}
          onChange={(e) => setAllDay(e.target.checked)}
        />
        All day
      </label>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="starts-at">
            {recurring ? "First date: " : ""}
            {form.allDay ? "Date" : "Start"} <span className="text-[#B5532A]">★</span>
          </Label>
          <Input
            id="starts-at"
            type={form.allDay ? "date" : "datetime-local"}
            value={form.allDay ? startLocal.slice(0, 10) : startLocal}
            onChange={(e) =>
              set("startsAt", toIso(form.allDay ? (e.target.value ? `${e.target.value}T00:00` : "") : e.target.value))
            }
            className="h-11 rounded-xl"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="ends-at">
            {form.allDay ? "Last day" : "End"}
            {!recurring && <span className="text-[#B5532A]"> ★</span>}
            {recurring && " (optional)"}
          </Label>
          <Input
            id="ends-at"
            type={form.allDay ? "date" : "datetime-local"}
            value={form.allDay ? endLocal.slice(0, 10) : endLocal}
            onChange={(e) =>
              set("endsAt", toIso(form.allDay ? (e.target.value ? `${e.target.value}T23:59` : "") : e.target.value))
            }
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

            <label className="flex flex-wrap items-center gap-2 text-sm">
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
                disabled={pattern.kind !== "every"}
                value={pattern.kind === "every" ? pattern.interval : 1}
                onChange={(e) =>
                  pattern.kind === "every" &&
                  patchPattern({ ...pattern, interval: Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1) })
                }
                className={numberClass}
              />
              <select
                aria-label="Repeat unit"
                disabled={pattern.kind !== "every"}
                value={pattern.kind === "every" ? pattern.unit : "week"}
                onChange={(e) =>
                  pattern.kind === "every" &&
                  patchPattern({
                    kind: "every",
                    interval: pattern.interval,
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

            <label className="flex flex-wrap items-center gap-2 text-sm">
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
                disabled={pattern.kind !== "day_of_month"}
                value={pattern.kind === "day_of_month" ? pattern.day : 1}
                onChange={(e) => pattern.kind === "day_of_month" && patchPattern({ ...pattern, day: Number(e.target.value) })}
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
                disabled={pattern.kind !== "day_of_month"}
                value={pattern.kind === "day_of_month" && pattern.month ? "year" : "month"}
                onChange={(e) =>
                  pattern.kind === "day_of_month" &&
                  patchPattern({
                    kind: "day_of_month",
                    day: pattern.day,
                    ...(e.target.value === "year" ? { month: pattern.month ?? Number(startDate?.slice(5, 7) ?? 1) } : {}),
                  })
                }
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

            <label className="flex flex-wrap items-center gap-2 text-sm">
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
                disabled={pattern.kind !== "nth_weekday"}
                value={pattern.kind === "nth_weekday" ? pattern.nth : "first"}
                onChange={(e) =>
                  pattern.kind === "nth_weekday" &&
                  patchPattern({ ...pattern, nth: e.target.value as (typeof NTH)[number]["id"] })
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
                disabled={pattern.kind !== "nth_weekday"}
                value={pattern.kind === "nth_weekday" ? pattern.weekday : "saturday"}
                onChange={(e) =>
                  pattern.kind === "nth_weekday" &&
                  patchPattern({ ...pattern, weekday: e.target.value as (typeof WEEKDAY_IDS)[number] })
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
