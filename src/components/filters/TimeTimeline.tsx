"use client";

import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from "react";
import {
  AM_PRESET,
  PM_PRESET,
  TRACK_END,
  TRACK_START,
  formatMinutes,
  snapMinutes,
  type TimePreset,
} from "@/lib/time-range";
import { cn } from "@/lib/utils";

const TIME_MIN_GAP = 30;

export function TimeTimeline({
  startMinutes,
  endMinutes,
  preset,
  onChange,
}: {
  startMinutes: number;
  endMinutes: number;
  preset: TimePreset;
  onChange: (next: {
    startMinutes: number;
    endMinutes: number;
    preset: TimePreset;
    fromPreset: boolean;
  }) => void;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const span = TRACK_END - TRACK_START || 1;

  const startPct = ((startMinutes - TRACK_START) / span) * 100;
  const endPct = ((endMinutes - TRACK_START) / span) * 100;

  const minutesFromClientX = useCallback((clientX: number) => {
    const track = trackRef.current;
    if (!track) return TRACK_START;
    const rect = track.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    return snapMinutes(TRACK_START + ratio * span);
  }, [span]);

  function applyPreset(which: "am" | "pm") {
    const range = which === "am" ? AM_PRESET : PM_PRESET;
    onChange({
      startMinutes: range.start,
      endMinutes: range.end,
      preset: which,
      fromPreset: true,
    });
  }

  function beginDrag(handle: "start" | "end", event: ReactPointerEvent) {
    event.preventDefault();
    const target = event.currentTarget as HTMLElement;
    target.setPointerCapture(event.pointerId);

    const onMove = (ev: PointerEvent) => {
      const minutes = minutesFromClientX(ev.clientX);
      if (handle === "start") {
        const nextStart = Math.min(minutes, endMinutes - TIME_MIN_GAP);
        onChange({
          startMinutes: Math.max(TRACK_START, nextStart),
          endMinutes,
          preset: null,
          fromPreset: false,
        });
      } else {
        const nextEnd = Math.max(minutes, startMinutes + TIME_MIN_GAP);
        onChange({
          startMinutes,
          endMinutes: Math.min(TRACK_END, nextEnd),
          preset: null,
          fromPreset: false,
        });
      }
    };

    const onUp = (ev: PointerEvent) => {
      target.releasePointerCapture(ev.pointerId);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  return (
    <div className="space-y-3" data-testid="time-timeline">
      <div className="flex gap-2">
        <button
          type="button"
          data-testid="preset-am"
          aria-pressed={preset === "am"}
          onClick={() => applyPreset("am")}
          className={cn(
            "flex-1 rounded-full border px-3 py-1.5 text-sm font-semibold transition",
            preset === "am"
              ? "border-[#14383A] bg-[#14383A] text-white"
              : "border-[#D7E4E5] bg-white text-[#14383A]",
          )}
        >
          AM
        </button>
        <button
          type="button"
          data-testid="preset-pm"
          aria-pressed={preset === "pm"}
          onClick={() => applyPreset("pm")}
          className={cn(
            "flex-1 rounded-full border px-3 py-1.5 text-sm font-semibold transition",
            preset === "pm"
              ? "border-[#14383A] bg-[#14383A] text-white"
              : "border-[#D7E4E5] bg-white text-[#14383A]",
          )}
        >
          PM
        </button>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-medium text-[#6B7C7D]">
          <span>12:00 am</span>
          <span>12:00 am</span>
        </div>
        <div className="flex items-center justify-between text-sm font-medium text-[#14383A]">
          <span data-testid="time-start-label">{formatMinutes(startMinutes)}</span>
          <span className="text-[#8A9A9B]">–</span>
          <span data-testid="time-end-label">{formatMinutes(endMinutes)}</span>
        </div>

        <div
          ref={trackRef}
          className="relative mx-1 h-10 touch-none select-none"
          aria-label="Time range"
        >
          <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[#E3EEEE]" />
          <div
            className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-[#167C80]"
            style={{ left: `${startPct}%`, right: `${100 - endPct}%` }}
          />
          <button
            type="button"
            aria-label={`Start time ${formatMinutes(startMinutes)}`}
            data-testid="time-handle-start"
            className="absolute top-1/2 size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#167C80] bg-white shadow-md"
            style={{ left: `${startPct}%` }}
            onPointerDown={(e) => beginDrag("start", e)}
          />
          <button
            type="button"
            aria-label={`End time ${formatMinutes(endMinutes)}`}
            data-testid="time-handle-end"
            className="absolute top-1/2 size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#167C80] bg-white shadow-md"
            style={{ left: `${endPct}%` }}
            onPointerDown={(e) => beginDrag("end", e)}
          />
        </div>
      </div>
    </div>
  );
}
