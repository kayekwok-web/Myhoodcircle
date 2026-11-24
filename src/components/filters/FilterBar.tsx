"use client";

import { Check, Search, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { WhenPopover } from "@/components/filters/WhenPopover";
import { Input } from "@/components/ui/input";
import { categories } from "@/lib/data";
import { createDefaultFilters } from "@/lib/filters";
import type { AccessibilityTag, FilterState } from "@/lib/types";
import { cn } from "@/lib/utils";

const moreOptions: { id: AccessibilityTag; label: string }[] = [
  { id: "free", label: "Free" },
  { id: "family", label: "Family" },
  { id: "sen", label: "SEN" },
  { id: "walking_independently", label: "Walking independently" },
  { id: "wheelchair", label: "Wheelchair accessible" },
  { id: "pushchair", label: "Pushchair friendly" },
  { id: "indoor", label: "Indoor" },
  { id: "outdoor", label: "Outdoor" },
  { id: "quiet", label: "Quiet / low sensory" },
  { id: "baby_friendly", label: "Baby friendly" },
  { id: "parking", label: "Parking" },
  { id: "changing", label: "Changing facilities" },
  { id: "dogs_welcome", label: "Dogs welcome" },
];

const specialAges: FilterState["specialAges"] = ["18+", "60+", "65+"];
const numericAges = Array.from({ length: 18 }, (_, i) => 17 - i);
const OTHER_CATEGORY_ID = "cat-other";

const chipClass = (active: boolean) =>
  cn(
    "min-h-11 shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold transition",
    active
      ? "border-[#167C80] bg-[#167C80] text-white"
      : "border-[#D7E4E5] bg-white text-[#14383A] hover:border-[#167C80]/45",
  );

/**
 * All filter sections shown at once (scroll on mobile, full view on desktop).
 * Each of When / Age / Category has tick (confirm) and cross (reset that section).
 */
export function FilterBar({
  filters,
  onChange,
}: {
  filters: FilterState;
  onChange: (next: FilterState) => void;
}) {
  // Local drafts so tick confirms and cross can cancel without saving mid-edit
  const [draftAges, setDraftAges] = useState(filters.ages);
  const [draftSpecialAges, setDraftSpecialAges] = useState(filters.specialAges);
  const [draftCategories, setDraftCategories] = useState(filters.categoryIds);
  const [draftOtherText, setDraftOtherText] = useState(
    filters.otherCategoryText,
  );
  const [draftMore, setDraftMore] = useState(filters.more);
  // Empty by default — user types free text or postcode themselves
  const [whereText, setWhereText] = useState("");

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
    setFilters({ ...filters, more: draftMore });
  }

  function resetMore() {
    setDraftMore([]);
    setFilters({ ...filters, more: [] });
  }

  function applyWhereText(value: string) {
    const trimmed = value.trim();
    if (!trimmed) {
      setFilters({ ...filters, where: null });
      return;
    }
    setFilters({
      ...filters,
      where: {
        label: trimmed,
        lat: filters.where?.lat ?? 52.5703,
        lng: filters.where?.lng ?? 1.1157,
        kind: "place",
      },
    });
  }

  const [postOpen, setPostOpen] = useState(false);

  return (
    <div
      className="mx-auto flex w-full max-w-3xl flex-col gap-5 lg:gap-6"
      data-testid="filter-panel"
    >
      <div className="flex items-center justify-end">
        <div className="relative">
          <button
            type="button"
            data-testid="filter-bar-post"
            className="min-h-11 rounded-full border border-[#167C80] bg-white px-4 text-sm font-semibold text-[#167C80] hover:bg-[#E8F4F4]"
            aria-expanded={postOpen}
            aria-haspopup="menu"
            onClick={() => setPostOpen((open) => !open)}
          >
            Post
          </button>
          {postOpen && (
            <div
              role="menu"
              className="absolute right-0 z-10 mt-2 min-w-[12rem] rounded-xl border border-[#E3EEEE] bg-white p-1 shadow-sm"
            >
              <Link
                role="menuitem"
                href="/activities/new"
                className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-[#14383A] hover:bg-[#F0F7F7]"
                onClick={() => setPostOpen(false)}
              >
                Create an activity
              </Link>
              <Link
                role="menuitem"
                href="/post"
                className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-[#14383A] hover:bg-[#F0F7F7]"
                onClick={() => setPostOpen(false)}
              >
                Post a coupon
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Where — blank field for free text / postcode */}
      <section className="space-y-2 rounded-2xl border border-[#E3EEEE] bg-white p-4">
        <p className="text-sm font-semibold text-[#14383A]">Where</p>
        <Input
          value={whereText}
          onChange={(e) => {
            setWhereText(e.target.value);
            applyWhereText(e.target.value);
          }}
          placeholder="Type a place, town or postcode"
          className="h-12 rounded-xl text-base"
          aria-label="Change location"
          data-testid="filter-where-input"
        />
      </section>

      {/* When — all date/time controls visible */}
      <section className="rounded-2xl border border-[#E3EEEE] bg-white p-4">
        <WhenPopover
          embedded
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

      {/* Age */}
      <section className="space-y-3 rounded-2xl border border-[#E3EEEE] bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-[#14383A]">Age</p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Confirm age filter"
              data-testid="age-apply"
              className="inline-flex size-10 items-center justify-center rounded-lg bg-[#167C80] text-white hover:bg-[#126568]"
              onClick={confirmAge}
            >
              <Check className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Clear age filter"
              data-testid="age-reset"
              className="inline-flex size-10 items-center justify-center rounded-lg text-[#6B7C7D] hover:bg-[#F0F7F7]"
              onClick={resetAge}
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
        <p className="text-sm text-[#5A6A6B]">
          Multiple ages mean the activity must suit{" "}
          <strong className="font-semibold text-[#14383A]">all</strong> selected
          ages.
        </p>
        <div className="flex flex-wrap gap-2">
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
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 md:grid-cols-9">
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
                  "min-h-11 rounded-lg border py-2 text-sm font-semibold",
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

      {/* Category */}
      <section className="space-y-3 rounded-2xl border border-[#E3EEEE] bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-[#14383A]">Category</p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Confirm category filter"
              data-testid="category-apply"
              className="inline-flex size-10 items-center justify-center rounded-lg bg-[#167C80] text-white hover:bg-[#126568]"
              onClick={confirmCategory}
            >
              <Check className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Clear category filter"
              data-testid="category-reset"
              className="inline-flex size-10 items-center justify-center rounded-lg text-[#6B7C7D] hover:bg-[#F0F7F7]"
              onClick={resetCategory}
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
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
            className="h-12 rounded-xl text-base"
            aria-label="Other category"
            data-testid="category-other-input"
          />
        )}
      </section>

      {/* More */}
      <section className="space-y-3 rounded-2xl border border-[#E3EEEE] bg-white p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-[#14383A]">More</p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Confirm more filters"
              className="inline-flex size-10 items-center justify-center rounded-lg bg-[#167C80] text-white hover:bg-[#126568]"
              onClick={confirmMore}
            >
              <Check className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Clear more filters"
              className="inline-flex size-10 items-center justify-center rounded-lg text-[#6B7C7D] hover:bg-[#F0F7F7]"
              onClick={resetMore}
            >
              <X className="size-4" />
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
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
        </div>
      </section>

      {/* Keyword search */}
      <section className="relative rounded-2xl border border-[#E3EEEE] bg-white p-4">
        <p className="mb-2 text-sm font-semibold text-[#14383A]">Search</p>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#6B7C7D]" />
          <Input
            value={filters.keyword}
            onChange={(e) => setFilters({ ...filters, keyword: e.target.value })}
            placeholder="Search, e.g. football"
            className="h-12 rounded-xl border-[#D7E4E5] bg-white pl-9 pr-9 text-base"
            aria-label="Search"
          />
          {filters.keyword && (
            <button
              type="button"
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B7C7D]"
              onClick={() => setFilters({ ...filters, keyword: "" })}
            >
              <X className="size-4" />
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
