"use client";

import { Check, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useMemo, useState } from "react";
import { TimeTimeline } from "@/components/filters/TimeTimeline";
import { createDefaultFilters } from "@/lib/filters";
import {
  addDaysKey,
  defaultTimeForDates,
  thisWeekendRange,
  toDateKey,
} from "@/lib/time-range";
import type { FilterState } from "@/lib/types";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function monthMatrix(viewYear: number, viewMonth: number): (string | null)[][] {
  const first = new Date(viewYear, viewMonth, 1);
  const startPad = (first.getDay() + 6) % 7;
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: (string | null)[] = [];
  for (let i = 0; i < startPad; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push(toDateKey(new Date(viewYear, viewMonth, d)));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const rows: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  return rows;
}

export function WhenPopover({
  filters,
  onApply,
  onReset,
  embedded = false,
  compact = false,
}: {
  filters: FilterState;
  onApply: (next: FilterState) => void;
  /** Cross: cancel selections and reset to today + current time. */
  onReset: () => void;
  /** When true, render without outer card chrome (used in stacked filter screen). */
  embedded?: boolean;
  /** Tighter calendar cells for multi-column filter layouts. */
  compact?: boolean;
}) {
  const defaults = createDefaultFilters();
  const today = toDateKey(new Date());
  const [dateStart, setDateStart] = useState<string | null>(filters.dateStart);
  const [dateEnd, setDateEnd] = useState<string | null>(filters.dateEnd);
  const [timeStart, setTimeStart] = useState(
    filters.timeStartMinutes ??
      defaultTimeForDates(filters.dateStart, filters.dateEnd).startMinutes,
  );
  const [timeEnd, setTimeEnd] = useState(
    filters.timeEndMinutes ??
      defaultTimeForDates(filters.dateStart, filters.dateEnd).endMinutes,
  );
  const [preset, setPreset] = useState(filters.timePreset);
  const [cursor, setCursor] = useState(() => {
    const base = filters.dateStart ?? today;
    const [y, m] = base.split("-").map(Number);
    return { year: y, month: m - 1 };
  });

  const rows = useMemo(
    () => monthMatrix(cursor.year, cursor.month),
    [cursor.year, cursor.month],
  );

  const monthLabel = new Date(cursor.year, cursor.month, 1).toLocaleString(
    "en-GB",
    { month: "long", year: "numeric" },
  );

  function applyDateDefaults(start: string | null, end: string | null) {
    const time = defaultTimeForDates(start, end);
    setTimeStart(time.startMinutes);
    setTimeEnd(time.endMinutes);
    setPreset(null);
  }

  function resetToTodayNow() {
    setDateStart(defaults.dateStart);
    setDateEnd(defaults.dateEnd);
    setTimeStart(defaults.timeStartMinutes ?? 0);
    setTimeEnd(defaults.timeEndMinutes ?? 24 * 60);
    setPreset(null);
    if (defaults.dateStart) {
      const [y, m] = defaults.dateStart.split("-").map(Number);
      setCursor({ year: y, month: m - 1 });
    }
    onReset();
  }

  function onDayClick(key: string) {
    if (!dateStart || (dateStart && dateEnd)) {
      setDateStart(key);
      setDateEnd(null);
      applyDateDefaults(key, null);
      return;
    }
    if (key < dateStart) {
      setDateStart(key);
      setDateEnd(dateStart);
      applyDateDefaults(key, dateStart);
    } else {
      setDateEnd(key);
      applyDateDefaults(dateStart, key);
    }
  }

  function inRange(key: string) {
    if (!dateStart) return false;
    const end = dateEnd ?? dateStart;
    return key >= dateStart && key <= end;
  }

  function isEdge(key: string) {
    if (!dateStart) return false;
    if (key === dateStart) return true;
    if (dateEnd && key === dateEnd) return true;
    return false;
  }

  const dayCellClass = compact
    ? "h-8 w-full rounded-md text-xs font-medium transition"
    : "aspect-square rounded-lg text-sm font-medium transition";
  const emptyDayClass = compact ? "h-8" : "aspect-square";

  const body = (
    <>
      <div className={cn("flex items-center justify-between gap-2", compact ? "mb-2" : "mb-3")}>
        <p className="text-sm font-semibold text-[#14383A]">When</p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Confirm when filter"
            data-testid="when-apply"
            className={cn(
              "inline-flex items-center justify-center rounded-lg bg-[#167C80] text-white hover:bg-[#126568]",
              compact ? "size-9" : "size-10",
            )}
            onClick={() =>
              onApply({
                ...filters,
                dateStart,
                dateEnd,
                timeStartMinutes: timeStart,
                timeEndMinutes: timeEnd,
                timePreset: preset,
              })
            }
          >
            <Check className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Reset when filter to today"
            data-testid="when-reset"
            className={cn(
              "inline-flex items-center justify-center rounded-lg text-[#6B7C7D] hover:bg-[#F0F7F7]",
              compact ? "size-9" : "size-10",
            )}
            onClick={resetToTodayNow}
          >
            <X className="size-4" />
          </button>
        </div>
      </div>

      <div className={cn(compact ? "space-y-2" : "space-y-3")}>
        <div>
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[#6B7C7D]">
            Date
          </p>
          <div className="mb-2 flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded-full border border-[#D7E4E5] bg-white px-3 py-1.5 text-sm font-semibold text-[#14383A] hover:border-[#167C80]/50"
              onClick={() => {
                const t = addDaysKey(today, 1);
                setDateStart(t);
                setDateEnd(null);
                applyDateDefaults(t, null);
              }}
            >
              Tomorrow
            </button>
            <button
              type="button"
              className="rounded-full border border-[#D7E4E5] bg-white px-3 py-1.5 text-sm font-semibold text-[#14383A] hover:border-[#167C80]/50"
              onClick={() => {
                const w = thisWeekendRange();
                setDateStart(w.start);
                setDateEnd(w.end);
                applyDateDefaults(w.start, w.end);
              }}
            >
              This weekend
            </button>
          </div>

          <div className="mb-1.5 flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous month"
              className="rounded-lg p-1.5 text-[#4A5C5D] hover:bg-[#F0F7F7]"
              onClick={() =>
                setCursor((c) => {
                  const d = new Date(c.year, c.month - 1, 1);
                  return { year: d.getFullYear(), month: d.getMonth() };
                })
              }
            >
              <ChevronLeft className="size-4" />
            </button>
            <p className="text-sm font-semibold text-[#14383A]">{monthLabel}</p>
            <button
              type="button"
              aria-label="Next month"
              className="rounded-lg p-1.5 text-[#4A5C5D] hover:bg-[#F0F7F7]"
              onClick={() =>
                setCursor((c) => {
                  const d = new Date(c.year, c.month + 1, 1);
                  return { year: d.getFullYear(), month: d.getMonth() };
                })
              }
            >
              <ChevronRight className="size-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-0.5 text-center text-[11px] font-medium text-[#8A9A9B]">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-0.5">
                {d}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-0.5">
            {rows.flatMap((row, ri) =>
              row.map((key, ci) => {
                if (!key) {
                  return (
                    <div key={`e-${ri}-${ci}`} className={emptyDayClass} />
                  );
                }
                const selected = isEdge(key);
                const ranged = inRange(key);
                const isToday = key === today;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => onDayClick(key)}
                    className={cn(
                      dayCellClass,
                      selected
                        ? "bg-[#167C80] text-white"
                        : ranged
                          ? "bg-[#E8F4F4] text-[#167C80]"
                          : "text-[#14383A] hover:bg-[#F0F7F7]",
                      isToday && !selected && "ring-1 ring-[#F28C5B]/70",
                    )}
                  >
                    {Number(key.slice(-2))}
                  </button>
                );
              }),
            )}
          </div>
        </div>

        <div className="border-t border-[#E3EEEE] pt-2.5">
          <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-[#6B7C7D]">
            Time
          </p>
          <TimeTimeline
            startMinutes={timeStart}
            endMinutes={timeEnd}
            preset={preset}
            onChange={({
              startMinutes,
              endMinutes,
              preset: nextPreset,
              fromPreset,
            }) => {
              setTimeStart(startMinutes);
              setTimeEnd(endMinutes);
              setPreset(fromPreset ? nextPreset : null);
            }}
          />
        </div>
      </div>
    </>
  );

  if (embedded) {
    return (
      <div data-testid="when-popover" className="space-y-1">
        {body}
      </div>
    );
  }

  return (
    <div
      className="w-[min(100vw-2rem,22rem)] rounded-2xl border border-[#D7E4E5] bg-white p-3 shadow-xl"
      data-testid="when-popover"
      role="dialog"
      aria-label="When"
    >
      {body}
    </div>
  );
}
