"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const selectClass =
  "mhc-select h-11 min-w-0 rounded-xl border border-input bg-background px-3 text-base disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20";

const pad = (n: number) => String(n).padStart(2, "0");
const daysIn = (year: number, month: number) => new Date(year, month, 0).getDate();

type Parts = { year: string; month: string; day: string };

function splitDate(value: string): Parts {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return m ? { year: m[1], month: String(Number(m[2])), day: String(Number(m[3])) } : { year: "", month: "", day: "" };
}

function joinDate({ year, month, day }: Parts): string {
  if (!year || !month || !day) return "";
  const safeDay = Math.min(Number(day), daysIn(Number(year), Number(month)));
  return `${year}-${pad(Number(month))}-${pad(safeDay)}`;
}

/** Day, month and year as three dropdowns, always in English whatever the browser language. */
export function EnglishDateInput({
  id,
  value,
  onChange,
  invalid,
  max,
  className,
  "aria-label": ariaLabel,
}: {
  id?: string;
  /** `YYYY-MM-DD`, or an empty string. */
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  /** Latest selectable date, `YYYY-MM-DD`. */
  max?: string;
  className?: string;
  "aria-label"?: string;
}) {
  const [draft, setDraft] = useState<Parts>(splitDate(value));
  const fromValue = splitDate(value);
  const parts = value ? fromValue : draft;
  const thisYear = new Date().getFullYear();
  const years = new Set<number>();
  const maxParts = max ? splitDate(max) : null;
  const maxYear = maxParts ? Number(maxParts.year) : Infinity;
  for (let y = thisYear - 1; y <= Math.min(thisYear + 6, maxYear); y++) years.add(y);
  if (parts.year && Number(parts.year) <= maxYear) years.add(Number(parts.year));
  const maxDay = parts.year && parts.month ? daysIn(Number(parts.year), Number(parts.month)) : 31;
  const label = ariaLabel ?? "Date";

  function update(patch: Partial<Parts>) {
    let next = { ...parts, ...patch };
    let joined = joinDate(next);
    if (max && joined && joined > max) {
      next = splitDate(max);
      joined = max;
    }
    setDraft(next);
    if (joined) onChange(joined);
    else if (value) onChange("");
  }

  return (
    <div id={id} className={cn("grid grid-cols-[4.5rem_1fr_6.5rem] gap-2", className)} role="group" aria-label={label}>
      <select
        aria-label={`${label}: day`}
        aria-invalid={invalid || undefined}
        value={parts.day}
        onChange={(e) => update({ day: e.target.value })}
        className={selectClass}
      >
        <option value="">Day</option>
        {Array.from({ length: maxDay }, (_, i) => i + 1).map((d) => (
          <option key={d} value={d}>
            {d}
          </option>
        ))}
      </select>
      <select
        aria-label={`${label}: month`}
        aria-invalid={invalid || undefined}
        value={parts.month}
        onChange={(e) => update({ month: e.target.value })}
        className={selectClass}
      >
        <option value="">Month</option>
        {MONTHS.map((m, i) => (
          <option key={m} value={i + 1}>
            {m}
          </option>
        ))}
      </select>
      <select
        aria-label={`${label}: year`}
        aria-invalid={invalid || undefined}
        value={parts.year}
        onChange={(e) => update({ year: e.target.value })}
        className={selectClass}
      >
        <option value="">Year</option>
        {[...years].sort().map((y) => (
          <option key={y} value={y}>
            {y}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Hour and minute as two dropdowns on a 24-hour clock. Minutes go in steps of 5, plus the current value. */
export function EnglishTimeInput({
  id,
  value,
  onChange,
  invalid,
  className,
  "aria-label": ariaLabel,
}: {
  id?: string;
  /** `HH:mm`, or an empty string. */
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  className?: string;
  "aria-label"?: string;
}) {
  const [draft, setDraft] = useState({ hour: "", minute: "" });
  const m = /^(\d{2}):(\d{2})/.exec(value);
  const parts = m ? { hour: String(Number(m[1])), minute: String(Number(m[2])) } : draft;
  const minutes = new Set<number>(Array.from({ length: 12 }, (_, i) => i * 5));
  if (parts.minute) minutes.add(Number(parts.minute));
  const label = ariaLabel ?? "Time";

  function update(patch: Partial<typeof parts>) {
    const next = { ...parts, ...patch };
    setDraft(next);
    if (next.hour !== "") onChange(`${pad(Number(next.hour))}:${pad(Number(next.minute || "0"))}`);
  }

  return (
    <div id={id} className={cn("grid grid-cols-2 gap-2", className)} role="group" aria-label={label}>
      <select
        aria-label={`${label}: hour`}
        aria-invalid={invalid || undefined}
        value={parts.hour}
        onChange={(e) => update({ hour: e.target.value })}
        className={selectClass}
      >
        <option value="">Hour</option>
        {Array.from({ length: 24 }, (_, i) => i).map((h) => (
          <option key={h} value={h}>
            {pad(h)}
          </option>
        ))}
      </select>
      <select
        aria-label={`${label}: minute`}
        aria-invalid={invalid || undefined}
        value={parts.minute}
        onChange={(e) => update({ minute: e.target.value })}
        className={selectClass}
      >
        <option value="">Min</option>
        {[...minutes].sort((a, b) => a - b).map((n) => (
          <option key={n} value={n}>
            {pad(n)}
          </option>
        ))}
      </select>
    </div>
  );
}

/** A date and a time together. Value is local wall time `YYYY-MM-DDTHH:mm`, or an empty string. */
export function EnglishDateTimeInput({
  id,
  value,
  onChange,
  invalid,
  "aria-label": ariaLabel,
  defaultTime = "10:00",
  maxDate,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  "aria-label"?: string;
  /** Time used when only a date has been picked so far. */
  defaultTime?: string;
  /** Latest selectable date, `YYYY-MM-DD`. */
  maxDate?: string;
}) {
  const [pickedTime, setPickedTime] = useState("");
  const [date, time] = value ? value.split("T") : ["", ""];
  const label = ariaLabel ?? "Date and time";
  return (
    <div id={id} className="grid gap-2 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
      <EnglishDateInput
        value={date}
        max={maxDate}
        invalid={invalid}
        aria-label={`${label} date`}
        onChange={(d) => onChange(d ? `${d}T${time || pickedTime || defaultTime}` : "")}
      />
      <EnglishTimeInput
        value={time ?? ""}
        invalid={invalid}
        aria-label={`${label} time`}
        onChange={(t) => {
          setPickedTime(t);
          if (date) onChange(`${date}T${t}`);
        }}
      />
    </div>
  );
}
