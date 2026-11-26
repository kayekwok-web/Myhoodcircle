"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  REPEAT_LABELS,
  type RepeatOption,
} from "@/lib/recurrence";

export function RepeatFields({
  repeat,
  repeatUntil,
  onRepeatChange,
  onRepeatUntilChange,
}: {
  repeat: RepeatOption;
  repeatUntil: string;
  onRepeatChange: (next: RepeatOption) => void;
  onRepeatUntilChange: (next: string) => void;
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2">
        <Label htmlFor="repeat">Repeats</Label>
        <select
          id="repeat"
          value={repeat}
          onChange={(e) => onRepeatChange(e.target.value as RepeatOption)}
          className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base"
        >
          {(Object.keys(REPEAT_LABELS) as RepeatOption[]).map((key) => (
            <option key={key} value={key}>
              {REPEAT_LABELS[key]}
            </option>
          ))}
        </select>
        {repeat !== "none" && (
          <p className="text-xs text-[#6B7C7D]">
            Needs a start and end time. Repeats on the same day and time.
          </p>
        )}
      </div>
      {repeat !== "none" && (
        <div className="space-y-2">
          <Label htmlFor="repeat-until">Repeat until (optional)</Label>
          <Input
            id="repeat-until"
            type="date"
            value={repeatUntil}
            onChange={(e) => onRepeatUntilChange(e.target.value)}
            className="h-11 rounded-xl"
          />
          <p className="text-xs text-[#6B7C7D]">Blank = until 31 Dec (next year if starting Sep–Dec).</p>
        </div>
      )}
    </div>
  );
}
