"use client";

import { X } from "lucide-react";
import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isoToLocalInput, type ActivityFormData } from "@/lib/activity-form";
import { REPEAT_LABELS, type RepeatOption } from "@/lib/recurrence";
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

function toIso(local: string): string {
  if (!local) return "";
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? "" : d.toISOString();
}

type Props = {
  form: ActivityFormData;
  set: <K extends keyof ActivityFormData>(key: K, value: ActivityFormData[K]) => void;
};

/** Date & time: all day, optional end, and a repeat rule with weekdays, an end date or count, and skipped dates. */
export function DateTimeSection({ form, set }: Props) {
  const [until, setUntil] = useState<"date" | "count">(form.repeatCount ? "count" : "date");
  const [skipInput, setSkipInput] = useState("");

  const startLocal = isoToLocalInput(form.startsAt);
  const endLocal = isoToLocalInput(form.endsAt);
  const repeating = form.repeat !== "none";

  function setAllDay(value: boolean) {
    set("allDay", value);
    if (value && form.startsAt) {
      set("startsAt", toIso(`${startLocal.slice(0, 10)}T00:00`));
      if (form.endsAt) set("endsAt", toIso(`${endLocal.slice(0, 10)}T23:59`));
    }
  }

  function toggleWeekday(n: number) {
    set(
      "repeatWeekdays",
      form.repeatWeekdays.includes(n)
        ? form.repeatWeekdays.filter((d) => d !== n)
        : [...form.repeatWeekdays, n].sort(),
    );
  }

  return (
    <div className="space-y-4">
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
          <Label htmlFor="starts-at">{form.allDay ? "Date" : "Starts"}</Label>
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
          <Label htmlFor="ends-at">{form.allDay ? "Last day (optional)" : "Ends (optional)"}</Label>
          <Input
            id="ends-at"
            type={form.allDay ? "date" : "datetime-local"}
            value={form.allDay ? endLocal.slice(0, 10) : endLocal}
            onChange={(e) =>
              set("endsAt", toIso(form.allDay ? (e.target.value ? `${e.target.value}T23:59` : "") : e.target.value))
            }
            className="h-11 rounded-xl"
          />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="repeat">Repeats</Label>
        <select
          id="repeat"
          value={form.repeat}
          onChange={(e) => set("repeat", e.target.value as RepeatOption)}
          className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base sm:w-72"
        >
          {(Object.keys(REPEAT_LABELS) as RepeatOption[]).map((key) => (
            <option key={key} value={key}>
              {REPEAT_LABELS[key]}
            </option>
          ))}
        </select>
      </div>

      {(form.repeat === "weekly" || form.repeat === "fortnightly") && (
        <fieldset className="space-y-2">
          <legend className="text-sm font-medium">On these days (optional)</legend>
          <div className="flex flex-wrap gap-2">
            {WEEKDAYS.map((d) => (
              <button
                key={d.n}
                type="button"
                aria-pressed={form.repeatWeekdays.includes(d.n)}
                onClick={() => toggleWeekday(d.n)}
                className={cn(
                  "min-h-10 min-w-12 rounded-full border px-3 text-sm",
                  form.repeatWeekdays.includes(d.n)
                    ? "border-[#167C80] bg-[#E8F4F4] font-medium text-[#14383A]"
                    : "border-[#D7E4E5] bg-white",
                )}
              >
                {d.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-[#6B7C7D]">Leave empty to repeat on the same day as the start.</p>
        </fieldset>
      )}

      {repeating && (
        <>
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
          </fieldset>

          <div className="space-y-2">
            <Label htmlFor="skip-date">Skip dates (optional)</Label>
            <div className="flex gap-2">
              <Input
                id="skip-date"
                type="date"
                value={skipInput}
                onChange={(e) => setSkipInput(e.target.value)}
                className="h-11 rounded-xl sm:w-60"
              />
              <button
                type="button"
                disabled={!skipInput || form.skipDates.includes(skipInput)}
                onClick={() => {
                  set("skipDates", [...form.skipDates, skipInput].sort());
                  setSkipInput("");
                }}
                className="h-11 rounded-xl border border-[#167C80] px-4 text-sm font-medium text-[#167C80] disabled:opacity-50"
              >
                Skip this date
              </button>
            </div>
            {form.skipDates.length > 0 && (
              <ul className="flex flex-wrap gap-2">
                {form.skipDates.map((d) => (
                  <li key={d} className="inline-flex items-center gap-1 rounded-full bg-[#F0F7F7] px-3 py-1 text-sm">
                    {d}
                    <button
                      type="button"
                      aria-label={`Stop skipping ${d}`}
                      onClick={() => set("skipDates", form.skipDates.filter((x) => x !== d))}
                    >
                      <X className="size-3.5" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
