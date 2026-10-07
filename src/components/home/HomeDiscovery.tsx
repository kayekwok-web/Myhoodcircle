"use client";

import { useEffect, useMemo, useState } from "react";
import { ActivityCard } from "@/components/activity/ActivityCard";
import { Logo } from "@/components/brand/Logo";
import { FilterBar } from "@/components/filters/FilterBar";
import { activities } from "@/lib/data";
import { defaultFilters, filterActivities } from "@/lib/filters";
import type { Activity, FilterState } from "@/lib/types";

export function HomeDiscovery({
  title = "What’s happening near you?",
  showBrand = true,
}: {
  title?: string;
  showBrand?: boolean;
}) {
  const [filters, setFilters] = useState<FilterState>(defaultFilters);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, []);

  const results = useMemo(() => {
    if (!ready) {
      return [] as Array<Activity & { distanceMiles?: number }>;
    }
    return filterActivities(activities, filters);
  }, [filters, ready]);

  return (
    <div className="flex flex-1 flex-col gap-5">
      {showBrand && (
        <header className="flex items-center justify-between gap-3">
          <Logo />
        </header>
      )}

      <section className="space-y-3">
        <h1 className="font-[family-name:var(--font-display)] text-[1.85rem] font-bold leading-tight tracking-tight text-[#14383A] sm:text-[2.1rem]">
          {title}
        </h1>
        <FilterBar filters={filters} onChange={setFilters} />
      </section>

      <section aria-live="polite" className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
            Activities
          </h2>
          <p className="text-sm text-[#6B7C7D]">
            {results.length} near {filters.where?.label.split(",")[0] ?? "you"}
          </p>
        </div>

        {!ready ? (
          <div className="rounded-2xl border border-[#E3EEEE] bg-white/70 px-4 py-10 text-center text-sm text-[#5A6A6B]">
            Loading activities…
          </div>
        ) : results.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#C9DADB] bg-white/70 px-4 py-10 text-center">
            <p className="font-[family-name:var(--font-display)] text-lg font-bold text-[#14383A]">
              Nothing matches these filters
            </p>
            <p className="mt-2 text-sm text-[#5A6A6B]">
              Try clearing Age or More filters, or search a different place.
            </p>
            <button
              type="button"
              className="mt-4 text-sm font-semibold text-[#167C80] underline"
              onClick={() => setFilters(defaultFilters)}
            >
              Reset filters
            </button>
          </div>
        ) : (
          results.map((activity) => (
            <ActivityCard
              key={activity.id}
              activity={activity}
              where={filters.where}
              distanceMiles={activity.distanceMiles}
            />
          ))
        )}
      </section>
    </div>
  );
}
