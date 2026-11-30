"use client";

import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActivityFormData } from "@/lib/activity-form";
import {
  ACCESS_FACILITIES,
  BOOKING_CONTACT_PLACEHOLDER,
  AGE_TAGS,
  FAMILY_FACILITIES,
  SENSORY_FACILITY,
  WHEELCHAIR_OPTIONS,
} from "@/lib/activity-spec";
import {
  BOOKING_MODES,
  PRICE_TAGS,
  emptyPriceRow,
  priceAndBookingLine,
  priceTagLabel,
} from "@/lib/price-rows";
import { SEND_ACCESS_OPTIONS, type SendAccess } from "@/lib/send-access";
import type { PriceRow, PriceTag } from "@/lib/types";
import { cn } from "@/lib/utils";

type Props = {
  form: ActivityFormData;
  set: <K extends keyof ActivityFormData>(key: K, value: ActivityFormData[K]) => void;
  /** Hide price and booking (shown only to owners posting as an organiser). */
  showPrice: boolean;
  lockedPrice: boolean;
};

function toggle(list: string[], id: string): string[] {
  return list.includes(id) ? list.filter((x) => x !== id) : [...list, id];
}

function Chip({ on, onClick, children, disabled }: { on: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "min-h-10 rounded-full border px-3 text-sm transition disabled:opacity-50",
        on ? "border-[#167C80] bg-[#E8F4F4] font-medium text-[#14383A]" : "border-[#D7E4E5] bg-white hover:border-[#167C80]/50",
      )}
    >
      {children}
    </button>
  );
}

const ageInput = (value: number | null) => (value === null ? "" : String(value));
const toAge = (text: string): number | null => {
  const digits = text.replace(/\D/g, "").slice(0, 3);
  return digits === "" ? null : Number(digits);
};

function PriceRowsEditor({
  rows,
  onChange,
  disabled,
}: {
  rows: PriceRow[];
  onChange: (rows: PriceRow[]) => void;
  disabled: boolean;
}) {
  const patch = (index: number, change: Partial<PriceRow>) =>
    onChange(rows.map((r, i) => (i === index ? { ...r, ...change } : r)));

  return (
    <div className="space-y-3">
      {rows.length === 0 && (
        <p className="text-sm text-[#5A6A6B]">No rows added: the activity is shown as Free.</p>
      )}
      <ul className="space-y-2">
        {rows.map((row, index) => (
          <li key={index} className="rounded-xl border border-[#E3EEEE] bg-white p-3" data-testid="price-row">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div
                className={cn(
                  "grid gap-2 sm:flex sm:items-end",
                  row.kind === "age" ? "grid-cols-[minmax(0,2fr)_minmax(0,1fr)]" : "grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]",
                )}
              >
                {row.kind === "age" ? (
                  <div className="space-y-1.5">
                    <Label className="text-xs">Age (leave blank for no limit)</Label>
                    <div className="grid grid-cols-2 gap-2 sm:flex">
                      <Input
                        value={ageInput(row.ageMin)}
                        inputMode="numeric"
                        placeholder="Youngest"
                        aria-label={`Youngest age, row ${index + 1}`}
                        disabled={disabled}
                        onChange={(e) => patch(index, { ageMin: toAge(e.target.value) })}
                        className="h-10 rounded-lg sm:w-24"
                      />
                      <Input
                        value={ageInput(row.ageMax)}
                        inputMode="numeric"
                        placeholder="Oldest"
                        aria-label={`Oldest age, row ${index + 1}`}
                        disabled={disabled}
                        onChange={(e) => patch(index, { ageMax: toAge(e.target.value) })}
                        className="h-10 rounded-lg sm:w-24"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <Label className="text-xs">Tag</Label>
                    {row.tag === "other" ? (
                      <Input
                        value={row.otherLabel ?? ""}
                        maxLength={40}
                        placeholder="What is this for? (required)"
                        aria-label={`Other tag, row ${index + 1}`}
                        disabled={disabled}
                        onChange={(e) => patch(index, { otherLabel: e.target.value })}
                        className="h-10 rounded-lg sm:w-52"
                      />
                    ) : (
                      <span className="inline-flex h-10 max-w-full items-center rounded-lg bg-[#E8F4F4] px-3 text-sm font-medium text-[#14383A]">
                        {priceTagLabel(row.tag)}
                      </span>
                    )}
                  </div>
                )}
                <div className="space-y-1.5">
                  <Label className="text-xs">Price (leave blank for free)</Label>
                  <div className="relative sm:w-32">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-[#5A6A6B]">£</span>
                    <Input
                      value={row.price}
                      inputMode="decimal"
                      aria-label={`Price in pounds, row ${index + 1}`}
                      disabled={disabled}
                      onChange={(e) => patch(index, { price: e.target.value.replace(/[^\d.]/g, "") })}
                      className="h-10 rounded-lg pl-6"
                    />
                  </div>
                </div>
              </div>
              <div className="flex items-end gap-2 sm:flex-1">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Label className="text-xs">Remarks</Label>
                  <Input
                    value={row.remarks}
                    maxLength={120}
                    placeholder="e.g. Includes 1 drink / parents free"
                    aria-label={`Remarks, row ${index + 1}`}
                    disabled={disabled}
                    onChange={(e) => patch(index, { remarks: e.target.value })}
                    className="h-10 rounded-lg"
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove price row ${index + 1}`}
                  disabled={disabled}
                  onClick={() => onChange(rows.filter((_, i) => i !== index))}
                >
                  <Trash2 className="text-red-600" />
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" disabled={disabled} onClick={() => onChange([...rows, emptyPriceRow("age")])}>
          <Plus /> Add
        </Button>
        <span className="text-xs text-[#6B7C7D]">or add a tag:</span>
        {PRICE_TAGS.map((tag) => (
          <button
            key={tag.id}
            type="button"
            disabled={disabled}
            onClick={() => onChange([...rows, emptyPriceRow("tag", tag.id as PriceTag)])}
            className="min-h-9 rounded-full border border-[#D7E4E5] bg-white px-3 text-sm hover:border-[#167C80]/50 disabled:opacity-50"
          >
            {tag.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Who it's for: ages, SEN, wheelchair access, family facilities, then price rows and booking. */
export function WhoForSection({ form, set, showPrice, lockedPrice }: Props) {
  return (
    <div className="space-y-5">
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Age suitability</legend>
        <div className="flex flex-wrap gap-2">
          {AGE_TAGS.map((tag) => (
            <Chip key={tag.id} on={form.ageTags.includes(tag.id)} onClick={() => set("ageTags", toggle(form.ageTags, tag.id))}>
              {tag.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Special educational needs and disabilities (SEN)</legend>
        <div className="flex flex-wrap gap-2">
          {SEND_ACCESS_OPTIONS.map((o) => (
            <Chip key={o.id} on={form.sendAccess === o.id} onClick={() => set("sendAccess", o.id as SendAccess)}>
              {o.label}
            </Chip>
          ))}
        </div>
        <p className="text-xs text-[#6B7C7D]">{SEND_ACCESS_OPTIONS.find((o) => o.id === form.sendAccess)?.hint}</p>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            className="size-4 accent-[#167C80]"
            checked={form.facilities.includes(SENSORY_FACILITY.id)}
            onChange={() => set("facilities", toggle(form.facilities, SENSORY_FACILITY.id))}
          />
          {SENSORY_FACILITY.label}
        </label>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Wheelchair accessibility</legend>
        <select
          id="wheelchair"
          aria-label="Wheelchair access"
          value={form.wheelchair}
          onChange={(e) => set("wheelchair", e.target.value)}
          className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base sm:w-72"
        >
          {WHEELCHAIR_OPTIONS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
        <div className="flex flex-wrap gap-2">
          {ACCESS_FACILITIES.map((f) => (
            <Chip key={f.id} on={form.facilities.includes(f.id)} onClick={() => set("facilities", toggle(form.facilities, f.id))}>
              {f.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Family facilities</legend>
        <div className="flex flex-wrap gap-2">
          {FAMILY_FACILITIES.map((f) => (
            <Chip key={f.id} on={form.facilities.includes(f.id)} onClick={() => set("facilities", toggle(form.facilities, f.id))}>
              {f.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      {showPrice && (
        <>
          <fieldset className="space-y-2" disabled={lockedPrice}>
            <legend className="text-sm font-medium">Price</legend>
            <PriceRowsEditor rows={form.priceRows} onChange={(rows) => set("priceRows", rows)} disabled={lockedPrice} />
          </fieldset>

          <fieldset className="space-y-2" disabled={lockedPrice}>
            <legend className="text-sm font-medium">Booking</legend>
            <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Booking">
              {BOOKING_MODES.map((m) => (
                <Chip key={m.id} on={form.bookingMode === m.id} disabled={lockedPrice} onClick={() => set("bookingMode", m.id)}>
                  {m.label}
                </Chip>
              ))}
            </div>
            {form.bookingMode !== "drop_in" && (
              <div className="space-y-2">
                <Label htmlFor="booking-url">Booking link or contact number</Label>
                <Input
                  id="booking-url"
                  value={form.bookingUrl}
                  disabled={lockedPrice}
                  onChange={(e) => set("bookingUrl", e.target.value)}
                  placeholder={BOOKING_CONTACT_PLACEHOLDER}
                  className="h-11 rounded-xl"
                />
              </div>
            )}
          </fieldset>
          <p className="text-sm text-[#5A6A6B]" data-testid="price-preview">
            Shown on activity cards: <strong className="text-[#14383A]">{priceAndBookingLine(form.priceRows, form.bookingMode)}</strong>
          </p>
        </>
      )}
    </div>
  );
}
