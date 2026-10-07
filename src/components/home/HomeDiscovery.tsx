"use client";

import { useRouter } from "next/navigation";
import { useMemo, useSyncExternalStore } from "react";
import { ActivityCard } from "@/components/activity/ActivityCard";
import { Logo } from "@/components/brand/Logo";
import { CouponCard } from "@/components/coupon/CouponCard";
import { FilterBar } from "@/components/filters/FilterBar";
import { PeekCarousel } from "@/components/home/PeekCarousel";
import { activities, coupons } from "@/lib/data";
import { defaultFilters, filterActivities } from "@/lib/filters";
import type { Activity } from "@/lib/types";
import { useDiscoveryFilters } from "@/store/discovery-filters";

const HOME_ACTIVITY_PREVIEW = 3;
const HOME_COUPON_PREVIEW = 2;

const emptySubscribe = () => () => {};

export function HomeDiscovery({
  title = "What’s happening near you?",
  showBrand = true,
  mode = "home",
}: {
  title?: string;
  showBrand?: boolean;
  /** Home shows a short mobile carousel; full lists every match. */
  mode?: "home" | "full";
}) {
  const router = useRouter();
  const filters = useDiscoveryFilters((s) => s.filters);
  const setFilters = useDiscoveryFilters((s) => s.setFilters);
  // Defer date-based filtering until client to avoid SSR/client mismatch.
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

  const homeActivities = results.slice(0, HOME_ACTIVITY_PREVIEW);
  const hasMoreActivities =
    mode === "home" && results.length > HOME_ACTIVITY_PREVIEW;

  const homeCoupons = coupons.slice(0, HOME_COUPON_PREVIEW);
  const hasMoreCoupons =
    mode === "home" && coupons.length > HOME_COUPON_PREVIEW;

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
        ) : mode === "home" ? (
          <>
            {/* Mobile: one main card + softened peeks */}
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
            {/* Desktop: compact vertical preview */}
            <div className="hidden space-y-3 md:block">
              {homeActivities.map((activity) => (
                <ActivityCard
                  key={activity.id}
                  activity={activity}
                  where={filters.where}
                  distanceMiles={activity.distanceMiles}
                />
              ))}
            </div>
          </>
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
          <div className="hidden space-y-3 md:block">
            {homeCoupons.map((coupon) => (
              <CouponCard key={coupon.id} coupon={coupon} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
