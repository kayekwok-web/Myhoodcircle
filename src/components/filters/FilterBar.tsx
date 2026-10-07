"use client";

import { Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { TimeTimeline } from "@/components/filters/TimeTimeline";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { categories } from "@/lib/data";
import {
  defaultTimelineRange,
  formatWhenChipLabel,
  isWhenFilterActive,
} from "@/lib/filters";
import { searchLocations } from "@/lib/geo";
import type { AccessibilityTag, FilterState } from "@/lib/types";
import { cn } from "@/lib/utils";

const whenOptions: { id: FilterState["when"]; label: string }[] = [
  { id: "any", label: "Any time" },
  { id: "today", label: "Today" },
  { id: "tomorrow", label: "Tomorrow" },
  { id: "weekend", label: "This weekend" },
  { id: "next7", label: "Next 7 days" },
];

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

const panelTitles: Record<Exclude<Panel, null>, string> = {
  when: "When",
  age: "Age",
  category: "Category",
  more: "More",
  where: "Where",
};

export function FilterBar({
  filters,
  onChange,
}: {
  filters: FilterState;
  onChange: (next: FilterState) => void;
}) {
  const [panel, setPanel] = useState<Panel>(null);
  const [whereQuery, setWhereQuery] = useState(filters.where?.label ?? "");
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
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [panel]);

  const timelineStart =
    filters.timeStartMinutes ?? defaultTimelineRange.startMinutes;
  const timelineEnd =
    filters.timeEndMinutes ?? defaultTimelineRange.endMinutes;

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
    {
      key: "where" as const,
      label: filters.where ? filters.where.label.split(",")[0] : "Where",
      active: Boolean(filters.where),
    },
  ];

  return (
    <div className="space-y-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#6B7C7D]" />
        <Input
          value={filters.keyword}
          onChange={(e) => setFilters({ ...filters, keyword: e.target.value })}
          placeholder="Search keywords, e.g. football"
          className="h-11 rounded-xl border-[#D7E4E5] bg-white pl-9 pr-9"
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

      <div className="flex gap-2 overflow-x-auto pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {chips.map((chip) => (
          <button
            key={chip.key}
            type="button"
            data-testid={`filter-chip-${chip.key}`}
            onClick={() => setPanel(chip.key)}
            className={cn(
              "shrink-0 rounded-full border px-3 py-1.5 text-sm font-medium transition",
              chip.active
                ? "border-[#167C80] bg-[#167C80] text-white"
                : "border-[#D7E4E5] bg-white text-[#14383A] hover:border-[#167C80]/50",
            )}
          >
            {chip.label}
          </button>
        ))}
      </div>

      {panel && (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true">
          <button
            type="button"
            aria-label="Close filters"
            className="absolute inset-0 bg-black/30"
            onClick={close}
          />
          <div
            data-testid="filter-panel"
            className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-hidden rounded-t-3xl bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-[#E3EEEE] px-4 py-3">
              <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#14383A]">
                {panelTitles[panel]}
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={close}
                className="rounded-full p-2 text-[#6B7C7D] hover:bg-[#F0F7F7]"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="overflow-y-auto px-4 py-4 pb-8">
              {panel === "when" && (
                <div className="space-y-5">
                  <div className="grid gap-2">
                    {whenOptions.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setFilters({ ...filters, when: opt.id })
                        }
                        className={cn(
                          "rounded-xl border px-4 py-3 text-left text-sm font-medium",
                          filters.when === opt.id
                            ? "border-[#167C80] bg-[#E8F4F4] text-[#167C80]"
                            : "border-[#E3EEEE] bg-white",
                        )}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2 border-t border-[#E3EEEE] pt-4">
                    <p className="text-sm font-semibold text-[#14383A]">
                      Time of day
                    </p>
                    <TimeTimeline
                      startMinutes={timelineStart}
                      endMinutes={timelineEnd}
                      preset={filters.timePreset}
                      onChange={({
                        startMinutes,
                        endMinutes,
                        preset,
                        fromPreset,
                      }) => {
                        setFilters({
                          ...filters,
                          timeStartMinutes: startMinutes,
                          timeEndMinutes: endMinutes,
                          timePreset: fromPreset ? preset : null,
                        });
                      }}
                    />
                    {(filters.timeStartMinutes !== null ||
                      filters.timePreset !== null) && (
                      <button
                        type="button"
                        className="text-sm font-medium text-[#167C80] underline"
                        onClick={() =>
                          setFilters({
                            ...filters,
                            timeStartMinutes: null,
                            timeEndMinutes: null,
                            timePreset: null,
                          })
                        }
                      >
                        Clear time range
                      </button>
                    )}
                  </div>

                  <Button
                    className="w-full bg-[#167C80] hover:bg-[#126568]"
                    onClick={close}
                  >
                    Done
                  </Button>
                </div>
              )}

              {panel === "age" && (
                <div className="space-y-4">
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
                          className={cn(
                            "rounded-full border px-3 py-1.5 text-sm font-medium",
                            active
                              ? "border-[#F28C5B] bg-[#F28C5B] text-white"
                              : "border-[#D7E4E5] bg-white",
                          )}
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
                            "rounded-lg border py-2 text-sm font-medium",
                            active
                              ? "border-[#167C80] bg-[#167C80] text-white"
                              : "border-[#E3EEEE] bg-white",
                          )}
                        >
                          {age}
                        </button>
                      );
                    })}
                  </div>
                  <Button
                    className="w-full bg-[#167C80] hover:bg-[#126568]"
                    onClick={close}
                  >
                    Done
                  </Button>
                </div>
              )}

              {panel === "category" && (
                <div className="space-y-3">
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
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left text-sm font-medium",
                          checked
                            ? "border-[#167C80] bg-[#E8F4F4] text-[#167C80]"
                            : "border-[#E3EEEE] bg-white",
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "flex size-5 items-center justify-center rounded border text-xs",
                            checked
                              ? "border-[#167C80] bg-[#167C80] text-white"
                              : "border-[#C9DADB]",
                          )}
                        >
                          {checked ? "✓" : ""}
                        </span>
                        {cat.name}
                      </button>
                    );
                  })}
                  <Button
                    className="w-full bg-[#167C80] hover:bg-[#126568]"
                    onClick={close}
                  >
                    Done
                  </Button>
                </div>
              )}

              {panel === "more" && (
                <div className="space-y-3">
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
                        className={cn(
                          "flex w-full items-center gap-3 rounded-xl border px-3 py-3 text-left text-sm font-medium",
                          checked
                            ? "border-[#167C80] bg-[#E8F4F4] text-[#167C80]"
                            : "border-[#E3EEEE] bg-white",
                        )}
                      >
                        <span
                          aria-hidden
                          className={cn(
                            "flex size-5 items-center justify-center rounded border text-xs",
                            checked
                              ? "border-[#167C80] bg-[#167C80] text-white"
                              : "border-[#C9DADB]",
                          )}
                        >
                          {checked ? "✓" : ""}
                        </span>
                        {opt.label}
                      </button>
                    );
                  })}
                  <Button
                    className="w-full bg-[#167C80] hover:bg-[#126568]"
                    onClick={close}
                  >
                    Done
                  </Button>
                </div>
              )}

              {panel === "where" && (
                <div className="space-y-3">
                  <Input
                    value={whereQuery}
                    onChange={(e) => setWhereQuery(e.target.value)}
                    placeholder="Postcode, town or place"
                    className="h-11 rounded-xl"
                  />
                  <div className="grid gap-2">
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
                          "rounded-xl border px-4 py-3 text-left text-sm",
                          filters.where?.label === loc.label
                            ? "border-[#167C80] bg-[#E8F4F4]"
                            : "border-[#E3EEEE] bg-white",
                        )}
                      >
                        <span className="font-medium text-[#14383A]">
                          {loc.label}
                        </span>
                        <Badge variant="secondary" className="ml-2 capitalize">
                          {loc.kind}
                        </Badge>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
