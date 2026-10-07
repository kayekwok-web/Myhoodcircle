"use client";

import { useRouter } from "next/navigation";
import { useMemo, useSyncExternalStore } from "react";
import { ActivityCard } from "@/components/activity/ActivityCard";
import { CouponCard } from "@/components/coupon/CouponCard";
import { FilterBar } from "@/components/filters/FilterBar";
import { PeekCarousel } from "@/components/home/PeekCarousel";
import { activities, coupons } from "@/lib/data";
import { createDefaultFilters, filterActivities } from "@/lib/filters";
import { selectHomeActivities } from "@/lib/home-selection";
import type { Activity } from "@/lib/types";
import { useDiscoveryFilters } from "@/store/discovery-filters";

const HOME_ACTIVITY_PREVIEW = 3;
const HOME_COUPON_PREVIEW = 3;

const emptySubscribe = () => () => {};

export function HomeDiscovery({
  title = "What’s happening near you?",
  mode = "home",
}: {
  title?: string;
  /** Home = curated horizontal discovery; full = Activities search list. */
  mode?: "home" | "full";
}) {
  const router = useRouter();
  const filters = useDiscoveryFilters((s) => s.filters);
  const setFilters = useDiscoveryFilters((s) => s.setFilters);
  const ready = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  const results = useMemo(() => {
    if (!ready) {
      return [] as Array<Activity & { distanceMiles?: number }>;
    }
    return filterActivities(activities, filters);
  }, [filters, ready]);

  const homeActivities = useMemo(
    () => selectHomeActivities(results, HOME_ACTIVITY_PREVIEW),
    [results],
  );
  const hasMoreActivities =
    mode === "home" && results.length > homeActivities.length;

  const homeCoupons = coupons.slice(0, HOME_COUPON_PREVIEW);
  const hasMoreCoupons =
    mode === "home" && coupons.length > HOME_COUPON_PREVIEW;

  return (
    <div className="flex flex-1 flex-col gap-6">
      <section className="space-y-3">
        <h1 className="font-[family-name:var(--font-display)] text-[1.85rem] font-bold leading-tight tracking-tight text-[#14383A] sm:text-[2.25rem]">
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
              Try a wider When range, or clear Age / More filters.
            </p>
            <button
              type="button"
              className="mt-4 text-sm font-semibold text-[#167C80] underline"
              onClick={() => setFilters(createDefaultFilters())}
            >
              Reset filters
            </button>
          </div>
        ) : mode === "home" ? (
          <>
            <div className="md:hidden">
              <PeekCarousel
                key={homeActivities.map((a) => a.id).join("|")}
                items={homeActivities}
                getKey={(a) => a.id}
                hasMore={hasMoreActivities}
                continueLabel="More nearby activities"
                onContinueBeyond={() => router.push("/activities")}
                renderItem={(activity) => (
                  <ActivityCard
                    activity={activity}
                    where={filters.where}
                    distanceMiles={activity.distanceMiles}
                  />
                )}
              />
            </div>
            {/* Desktop: horizontal discovery row, not a long results list */}
            <div className="hidden gap-4 overflow-x-auto pb-1 md:flex [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {homeActivities.map((activity) => (
                <div
                  key={activity.id}
                  className="w-[min(22rem,70%)] shrink-0"
                >
                  <ActivityCard
                    activity={activity}
                    where={filters.where}
                    distanceMiles={activity.distanceMiles}
                  />
                </div>
              ))}
              {hasMoreActivities && (
                <button
                  type="button"
                  onClick={() => router.push("/activities")}
                  className="flex w-48 shrink-0 items-center justify-center rounded-2xl border border-dashed border-[#C9DADB] bg-white/60 px-4 text-sm font-medium text-[#5A6A6B] hover:border-[#167C80]/40"
                >
                  More nearby activities
                </button>
              )}
            </div>
          </>
        ) : (
          <div className="grid gap-3 lg:max-w-2xl">
            {results.map((activity) => (
              <ActivityCard
                key={activity.id}
                activity={activity}
                where={filters.where}
                distanceMiles={activity.distanceMiles}
              />
            ))}
          </div>
        )}
      </section>

      {mode === "home" && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
              Coupons
            </h2>
            <p className="text-sm text-[#6B7C7D]">
              {coupons.length} near {filters.where?.label.split(",")[0] ?? "you"}
            </p>
          </div>

          <div className="md:hidden">
            <PeekCarousel
              key={homeCoupons.map((c) => c.id).join("|")}
              items={homeCoupons}
              getKey={(c) => c.id}
              hasMore={hasMoreCoupons}
              continueLabel="More nearby coupons"
              onContinueBeyond={() => router.push("/coupons")}
              renderItem={(coupon) => <CouponCard coupon={coupon} />}
            />
          </div>
          <div className="hidden gap-4 overflow-x-auto pb-1 md:flex [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {homeCoupons.map((coupon) => (
              <div key={coupon.id} className="w-[min(22rem,70%)] shrink-0">
                <CouponCard coupon={coupon} />
              </div>
            ))}
            {hasMoreCoupons && (
              <button
                type="button"
                onClick={() => router.push("/coupons")}
                className="flex w-48 shrink-0 items-center justify-center rounded-2xl border border-dashed border-[#C9DADB] bg-white/60 px-4 text-sm font-medium text-[#5A6A6B] hover:border-[#167C80]/40"
              >
                More nearby coupons
              </button>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
