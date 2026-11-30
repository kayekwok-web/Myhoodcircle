"use client";

import { Check, Search, X } from "lucide-react";
import { useState } from "react";
import { WhenPopover } from "@/components/filters/WhenPopover";
import { PlaceSearchInput } from "@/components/places/PlaceSearchInput";
import { Input } from "@/components/ui/input";
import { categories } from "@/lib/data";
import { createDefaultFilters } from "@/lib/filters";
import { SEND_FILTER_OPTIONS, type SendChoice } from "@/lib/send-access";
import type { AccessibilityTag, FilterState } from "@/lib/types";
import { cn } from "@/lib/utils";

const moreOptions: { id: AccessibilityTag; label: string }[] = [
  { id: "free", label: "Free" },
  { id: "drop_in", label: "Drop in" },
  { id: "family", label: "Family" },
  { id: "walking_independently", label: "Walking independently" },
  { id: "wheelchair", label: "Wheelchair accessible" },
  { id: "pushchair", label: "Pushchair friendly" },
  { id: "indoor", label: "Indoor" },
  { id: "outdoor", label: "Outdoor" },
  { id: "quiet", label: "Quiet / low sensory" },
  { id: "baby_friendly", label: "Baby friendly" },
  { id: "parking", label: "Parking" },
  { id: "free_parking", label: "Free parking" },
  { id: "changing", label: "Changing facilities" },
  { id: "dogs_welcome", label: "Dogs welcome" },
];

const specialAges: FilterState["specialAges"] = ["18+", "60+", "65+"];
const numericAges = Array.from({ length: 18 }, (_, i) => 17 - i);
const OTHER_CATEGORY_ID = "cat-other";

const chipClass = (active: boolean) =>
  cn(
    "min-h-10 shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold transition",
    active
      ? "border-[#167C80] bg-[#167C80] text-white"
      : "border-[#D7E4E5] bg-white text-[#14383A] hover:border-[#167C80]/45",
  );

/**
 * Filter sections: stacked on mobile; 3 columns on desktop (L/C/R).
 * Each of When / Age / Category has tick (confirm) and cross (reset).
 */
export function FilterBar({
  filters,
  onChange,
}: {
  filters: FilterState;
  onChange: (next: FilterState) => void;
}) {
  const [draftAges, setDraftAges] = useState(filters.ages);
  const [draftSpecialAges, setDraftSpecialAges] = useState(filters.specialAges);
  const [draftCategories, setDraftCategories] = useState(filters.categoryIds);
  const [draftOtherText, setDraftOtherText] = useState(
    filters.otherCategoryText,
  );
  const [draftMore, setDraftMore] = useState(filters.more);
  const [draftSend, setDraftSend] = useState<SendChoice[]>(filters.send);
  // Prefill from homepage / current discovery location; type over for another place.
  const [whereText, setWhereText] = useState(filters.where?.label ?? "");

  function setFilters(next: FilterState) {
    onChange(next);
  }

  function confirmAge() {
    setFilters({
      ...filters,
      ages: draftAges,
      specialAges: draftSpecialAges,
    });
  }

  function resetAge() {
    setDraftAges([]);
    setDraftSpecialAges([]);
    setFilters({
      ...filters,
      ages: [],
      specialAges: [],
    });
  }

  function confirmCategory() {
    setFilters({
      ...filters,
      categoryIds: draftCategories,
      otherCategoryText: draftCategories.includes(OTHER_CATEGORY_ID)
        ? draftOtherText
        : "",
    });
  }

  function resetCategory() {
    setDraftCategories([]);
    setDraftOtherText("");
    setFilters({
      ...filters,
      categoryIds: [],
      otherCategoryText: "",
    });
  }

  function confirmMore() {
    setFilters({ ...filters, more: draftMore, send: draftSend });
  }

  function resetMore() {
    setDraftMore([]);
    setDraftSend([]);
    setFilters({ ...filters, more: [], send: [] });
  }

  const whereSection = (
    <section className="space-y-2 rounded-2xl border border-[#E3EEEE] bg-white p-3 sm:p-4">
      <p className="text-sm font-semibold text-[#14383A]">Where</p>
      <PlaceSearchInput
        value={whereText}
        onChange={(next) => {
          setWhereText(next);
          if (!next.trim()) {
            setFilters({ ...filters, where: null });
          }
        }}
        onSelect={(place) => {
          setWhereText(place.label);
          setFilters({
            ...filters,
            where: {
              label: place.label,
              lat: place.lat,
              lng: place.lng,
              kind: place.kind === "town" || place.kind === "postcode"
                ? place.kind
                : "place",
            },
          });
        }}
        placeholder="Your current location"
        inputClassName="h-11 rounded-xl text-base"
        aria-label="Change location"
        data-testid="filter-where-input"
      />
      <p className="text-xs text-[#6B7C7D]">
        Saved places first; OpenStreetMap only if nothing local matches.
      </p>
    </section>
  );

  const whenSection = (
    <section className="rounded-2xl border border-[#E3EEEE] bg-white p-3 sm:p-4">
      <WhenPopover
        embedded
        compact
        filters={filters}
        onApply={(next) => setFilters(next)}
        onReset={() => {
          const defaults = createDefaultFilters();
          setFilters({
            ...filters,
            dateStart: defaults.dateStart,
            dateEnd: defaults.dateEnd,
            timeStartMinutes: defaults.timeStartMinutes,
            timeEndMinutes: defaults.timeEndMinutes,
            timePreset: null,
          });
        }}
      />
    </section>
  );

  const ageSection = (
    <section className="space-y-2.5 rounded-2xl border border-[#E3EEEE] bg-white p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-[#14383A]">Age</p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Confirm age filter"
            data-testid="age-apply"
            className="inline-flex size-9 items-center justify-center rounded-lg bg-[#167C80] text-white hover:bg-[#126568]"
            onClick={confirmAge}
          >
            <Check className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Clear age filter"
            data-testid="age-reset"
            className="inline-flex size-9 items-center justify-center rounded-lg text-[#6B7C7D] hover:bg-[#F0F7F7]"
            onClick={resetAge}
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
      <p className="text-xs text-[#5A6A6B] sm:text-sm">
        Multiple ages mean the activity must suit{" "}
        <strong className="font-semibold text-[#14383A]">all</strong> selected
        ages.
      </p>
      <div className="flex flex-wrap gap-1.5">
        {specialAges.map((age) => {
          const active = draftSpecialAges.includes(age);
          return (
            <button
              key={age}
              type="button"
              data-testid={`age-special-${age}`}
              onClick={() =>
                setDraftSpecialAges(
                  active
                    ? draftSpecialAges.filter((a) => a !== age)
                    : [...draftSpecialAges, age],
                )
              }
              className={chipClass(active)}
            >
              {age}
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-6 gap-1.5 lg:grid-cols-6">
        {numericAges.map((age) => {
          const active = draftAges.includes(age);
          return (
            <button
              key={age}
              type="button"
              data-testid={`age-${age}`}
              onClick={() =>
                setDraftAges(
                  active
                    ? draftAges.filter((a) => a !== age)
                    : [...draftAges, age].sort((a, b) => b - a),
                )
              }
              className={cn(
                "min-h-9 rounded-lg border py-1.5 text-sm font-semibold",
                active
                  ? "border-[#167C80] bg-[#167C80] text-white"
                  : "border-[#E3EEEE] bg-white text-[#14383A]",
              )}
            >
              {age}
            </button>
          );
        })}
      </div>
    </section>
  );

  const categorySection = (
    <section className="space-y-2.5 rounded-2xl border border-[#E3EEEE] bg-white p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-[#14383A]">Category</p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Confirm category filter"
            data-testid="category-apply"
            className="inline-flex size-9 items-center justify-center rounded-lg bg-[#167C80] text-white hover:bg-[#126568]"
            onClick={confirmCategory}
          >
            <Check className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Clear category filter"
            data-testid="category-reset"
            className="inline-flex size-9 items-center justify-center rounded-lg text-[#6B7C7D] hover:bg-[#F0F7F7]"
            onClick={resetCategory}
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {categories.map((cat) => {
          const checked = draftCategories.includes(cat.id);
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() =>
                setDraftCategories(
                  checked
                    ? draftCategories.filter((id) => id !== cat.id)
                    : [...draftCategories, cat.id],
                )
              }
              className={chipClass(checked)}
            >
              {cat.name}
            </button>
          );
        })}
      </div>
      {draftCategories.includes(OTHER_CATEGORY_ID) && (
        <Input
          value={draftOtherText}
          onChange={(e) => setDraftOtherText(e.target.value)}
          placeholder="Type what you want"
          className="h-11 rounded-xl text-base"
          aria-label="Other category"
          data-testid="category-other-input"
        />
      )}
    </section>
  );

  const moreSection = (
    <section className="space-y-2.5 rounded-2xl border border-[#E3EEEE] bg-white p-3 sm:p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-[#14383A]">More</p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Confirm more filters"
            className="inline-flex size-9 items-center justify-center rounded-lg bg-[#167C80] text-white hover:bg-[#126568]"
            onClick={confirmMore}
          >
            <Check className="size-4" />
          </button>
          <button
            type="button"
            aria-label="Clear more filters"
            className="inline-flex size-9 items-center justify-center rounded-lg text-[#6B7C7D] hover:bg-[#F0F7F7]"
            onClick={resetMore}
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {moreOptions.map((opt) => {
          const checked = draftMore.includes(opt.id);
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() =>
                setDraftMore(
                  checked
                    ? draftMore.filter((t) => t !== opt.id)
                    : [...draftMore, opt.id],
                )
              }
              className={chipClass(checked)}
            >
              {opt.label}
            </button>
          );
        })}
        {SEND_FILTER_OPTIONS.map((opt) => {
          const checked = draftSend.includes(opt.id);
          return (
            <button
              key={opt.id}
              type="button"
              data-testid={`send-${opt.id}`}
              aria-pressed={checked}
              onClick={() =>
                setDraftSend(
                  checked
                    ? draftSend.filter((t) => t !== opt.id)
                    : [...draftSend, opt.id],
                )
              }
              className={chipClass(checked)}
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </section>
  );

  const searchSection = (
    <section className="relative rounded-2xl border border-[#E3EEEE] bg-white p-3 sm:p-4">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#6B7C7D]" />
        <Input
          value={filters.keyword}
          onChange={(e) => setFilters({ ...filters, keyword: e.target.value })}
          placeholder="Enter keywords"
          className="h-11 rounded-xl border-[#D7E4E5] bg-white pl-9 pr-9 text-base"
          aria-label="Enter keywords"
        />
        {filters.keyword && (
          <button
            type="button"
            aria-label="Clear keywords"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7C7D]"
            onClick={() => setFilters({ ...filters, keyword: "" })}
          >
            <X className="size-4" />
          </button>
        )}
      </div>
    </section>
  );

  return (
    <div
      className="mx-auto flex w-full max-w-3xl flex-col gap-4 lg:max-w-none lg:grid lg:h-full lg:grid-cols-3 lg:gap-4 lg:overflow-hidden"
      data-testid="filter-panel"
    >
      {/* Mobile: single column stack. Desktop L / C / R. */}
      <div className="flex flex-col gap-4 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
        {whereSection}
        {whenSection}
      </div>
      <div className="flex flex-col gap-4 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
        {ageSection}
        {categorySection}
      </div>
      <div className="flex flex-col gap-4 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
        {moreSection}
        {searchSection}
      </div>
    </div>
  );
}
