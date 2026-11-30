"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ActivityFormData } from "@/lib/activity-form";
import { AGE_TAGS, FAMILY_FACILITIES, PRICE_KINDS, WHEELCHAIR_OPTIONS } from "@/lib/activity-spec";
import { SEND_ACCESS_OPTIONS, type SendAccess } from "@/lib/send-access";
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

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={cn(
        "min-h-10 rounded-full border px-3 text-sm transition",
        on ? "border-[#167C80] bg-[#E8F4F4] font-medium text-[#14383A]" : "border-[#D7E4E5] bg-white hover:border-[#167C80]/50",
      )}
    >
      {children}
    </button>
  );
}

/** Who it's for: ages, SEND, wheelchair access, family facilities, price and booking. */
export function WhoForSection({ form, set, showPrice, lockedPrice }: Props) {
  return (
    <div className="space-y-5">
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Ages</legend>
        <div className="flex flex-wrap gap-2">
          {AGE_TAGS.map((tag) => (
            <Chip key={tag.id} on={form.ageTags.includes(tag.id)} onClick={() => set("ageTags", toggle(form.ageTags, tag.id))}>
              {tag.label}
            </Chip>
          ))}
        </div>
      </fieldset>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Special educational needs and disabilities (SEND)</legend>
        <div className="flex flex-wrap gap-2">
          {SEND_ACCESS_OPTIONS.map((o) => (
            <Chip key={o.id} on={form.sendAccess === o.id} onClick={() => set("sendAccess", o.id as SendAccess)}>
              {o.label}
            </Chip>
          ))}
        </div>
        <p className="text-xs text-[#6B7C7D]">
          {SEND_ACCESS_OPTIONS.find((o) => o.id === form.sendAccess)?.hint}
        </p>
      </fieldset>

      <div className="space-y-2">
        <Label htmlFor="wheelchair">Wheelchair access</Label>
        <select
          id="wheelchair"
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
      </div>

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
            <div className="flex flex-wrap items-center gap-2">
              {PRICE_KINDS.map((k) => (
                <Chip
                  key={k.id}
                  on={form.priceKind === k.id}
                  onClick={() => set("priceKind", form.priceKind === k.id ? "" : k.id)}
                >
                  {k.label}
                </Chip>
              ))}
              {form.priceKind === "paid" && (
                <>
                  <Input
                    value={form.priceAmount}
                    onChange={(e) => set("priceAmount", e.target.value)}
                    aria-label="Price in pounds"
                    placeholder="£5"
                    className="h-10 w-28 rounded-lg"
                  />
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      className="size-4 accent-[#167C80]"
                      checked={form.priceFrom}
                      onChange={(e) => set("priceFrom", e.target.checked)}
                    />
                    “From” price
                  </label>
                </>
              )}
            </div>
          </fieldset>
          <div className="space-y-2">
            <Label htmlFor="booking-url">Booking link (optional)</Label>
            <Input
              id="booking-url"
              value={form.bookingUrl}
              disabled={lockedPrice}
              onChange={(e) => set("bookingUrl", e.target.value)}
              placeholder="https://"
              className="h-11 rounded-xl"
            />
          </div>
        </>
      )}
    </div>
  );
}
