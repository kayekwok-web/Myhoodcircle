"use client";

import { Check, MapPin, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { WhenPopover } from "@/components/filters/WhenPopover";
import { Input } from "@/components/ui/input";
import { categories } from "@/lib/data";
import { formatWhenChipLabel, isWhenFilterActive } from "@/lib/filters";
import { searchLocations } from "@/lib/geo";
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

type Panel = "when" | "age" | "category" | "more" | "where" | null;

const chipClass = (active: boolean) =>
  cn(
    "shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold transition",
    active
      ? "border-[#167C80] bg-[#167C80] text-white"
      : "border-[#D7E4E5] bg-white text-[#14383A] hover:border-[#167C80]/45",
  );

export function FilterBar({
  filters,
  onChange,
}: {
  filters: FilterState;
  onChange: (next: FilterState) => void;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const [whereQuery, setWhereQuery] = useState(filters.where?.label ?? "");
  const barRef = useRef<HTMLDivElement>(null);
  const locationHits = useMemo(
    () => searchLocations(whereQuery),
    [whereQuery],
  );

  function close() {
    setPanel(null);
  }

  function setFilters(next: FilterState) {
    onChange(next);
  }

  useEffect(() => {
    if (!panel) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    const onPointer = (e: MouseEvent) => {
      if (!barRef.current?.contains(e.target as Node)) close();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("mousedown", onPointer);
    };
  }, [panel]);

  const chips = [
    {
      key: "when" as const,
      label: formatWhenChipLabel(filters),
      active: isWhenFilterActive(filters),
    },
    {
      key: "age" as const,
      label:
        filters.ages.length || filters.specialAges.length
          ? `Age (${filters.ages.length + filters.specialAges.length})`
          : "Age",
      active: filters.ages.length > 0 || filters.specialAges.length > 0,
    },
    {
      key: "category" as const,
      label: filters.categoryIds.length
        ? `Category (${filters.categoryIds.length})`
        : "Category",
      active: filters.categoryIds.length > 0,
    },
    {
      key: "more" as const,
      label: filters.more.length ? `More (${filters.more.length})` : "More",
      active: filters.more.length > 0,
    },
  ];

  return (
    <div ref={barRef} className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm text-[#4A5C5D]">
        <MapPin className="size-4 shrink-0 text-[#167C80]" aria-hidden />
        <span className="font-medium text-[#14383A]">
          {filters.where?.label ?? "Choose a location"}
        </span>
        <button
          type="button"
          data-testid="filter-chip-where"
          onClick={() => setPanel(panel === "where" ? null : "where")}
          className={chipClass(panel === "where")}
        >
          Change
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {chips.map((chip) => (
          <button
            key={chip.key}
            type="button"
            data-testid={`filter-chip-${chip.key}`}
            onClick={() => setPanel(panel === chip.key ? null : chip.key)}
            className={chipClass(chip.active || panel === chip.key)}
          >
            {chip.label}
          </button>
        ))}

        <div className="relative min-w-[12rem] flex-1 basis-full sm:basis-48">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#6B7C7D]" />
          <Input
            value={filters.keyword}
            onChange={(e) => setFilters({ ...filters, keyword: e.target.value })}
            placeholder="Search, e.g. football"
            className="h-9 rounded-full border-[#D7E4E5] bg-white pl-9 pr-9 text-sm"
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
      </div>

      {panel === "when" && (
        <div className="relative z-40">
          <WhenPopover
            filters={filters}
            onApply={(next) => {
              setFilters(next);
              close();
            }}
            onClose={close}
          />
        </div>
      )}

      {panel === "age" && (
        <FilterPopover title="Age" onClose={close} onApply={close}>
          <p className="text-sm text-[#5A6A6B]">
            Multiple ages mean the activity must suit{" "}
            <strong className="font-semibold text-[#14383A]">all</strong>{" "}
            selected ages.
          </p>
          <div className="flex flex-wrap gap-2">
            {specialAges.map((age) => {
              const active = filters.specialAges.includes(age);
              return (
                <button
                  key={age}
                  type="button"
                  data-testid={`age-special-${age}`}
                  onClick={() =>
                    setFilters({
                      ...filters,
                      specialAges: active
                        ? filters.specialAges.filter((a) => a !== age)
                        : [...filters.specialAges, age],
                    })
                  }
                  className={chipClass(active)}
                >
                  {age}
                </button>
              );
            })}
          </div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {numericAges.map((age) => {
              const active = filters.ages.includes(age);
              return (
                <button
                  key={age}
                  type="button"
                  data-testid={`age-${age}`}
                  onClick={() =>
                    setFilters({
                      ...filters,
                      ages: active
                        ? filters.ages.filter((a) => a !== age)
                        : [...filters.ages, age].sort((a, b) => b - a),
                    })
                  }
                  className={cn(
                    "rounded-lg border py-2 text-sm font-semibold",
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
        </FilterPopover>
      )}

      {panel === "category" && (
        <FilterPopover title="Category" onClose={close} onApply={close}>
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => {
              const checked = filters.categoryIds.includes(cat.id);
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() =>
                    setFilters({
                      ...filters,
                      categoryIds: checked
                        ? filters.categoryIds.filter((id) => id !== cat.id)
                        : [...filters.categoryIds, cat.id],
                    })
                  }
                  className={chipClass(checked)}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </FilterPopover>
      )}

      {panel === "more" && (
        <FilterPopover title="More" onClose={close} onApply={close}>
          <div className="flex flex-wrap gap-2">
            {moreOptions.map((opt) => {
              const checked = filters.more.includes(opt.id);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setFilters({
                      ...filters,
                      more: checked
                        ? filters.more.filter((t) => t !== opt.id)
                        : [...filters.more, opt.id],
                    })
                  }
                  className={chipClass(checked)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </FilterPopover>
      )}

      {panel === "where" && (
        <FilterPopover title="Where" onClose={close} onApply={close}>
          <Input
            value={whereQuery}
            onChange={(e) => setWhereQuery(e.target.value)}
            placeholder="Postcode, town or place"
            className="h-10 rounded-xl"
          />
          <div className="grid max-h-56 gap-1 overflow-y-auto">
            {locationHits.map((loc) => (
              <button
                key={loc.label}
                type="button"
                onClick={() => {
                  setFilters({ ...filters, where: loc });
                  setWhereQuery(loc.label);
                  close();
                }}
                className={cn(
                  "rounded-xl border px-3 py-2.5 text-left text-sm",
                  filters.where?.label === loc.label
                    ? "border-[#167C80] bg-[#E8F4F4]"
                    : "border-[#E3EEEE] bg-white hover:border-[#167C80]/40",
                )}
              >
                <span className="font-medium text-[#14383A]">{loc.label}</span>
              </button>
            ))}
          </div>
        </FilterPopover>
      )}
    </div>
  );
}

function FilterPopover({
  title,
  onClose,
  onApply,
  children,
}: {
  title: string;
  onClose: () => void;
  onApply: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="relative z-40 w-full max-w-lg rounded-2xl border border-[#D7E4E5] bg-white p-3 shadow-xl"
      role="dialog"
      aria-label={title}
      data-testid="filter-panel"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-[#14383A]">{title}</p>
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={`Apply ${title}`}
            className="inline-flex size-8 items-center justify-center rounded-lg bg-[#167C80] text-white hover:bg-[#126568]"
            onClick={onApply}
          >
            <Check className="size-4" />
          </button>
          <button
            type="button"
            aria-label={`Close ${title}`}
            className="inline-flex size-8 items-center justify-center rounded-lg text-[#6B7C7D] hover:bg-[#F0F7F7]"
            onClick={onClose}
          >
            <X className="size-4" />
          </button>
        </div>
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}
