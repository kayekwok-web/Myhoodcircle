"use client";

import { X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ActivityCard } from "@/components/activity/ActivityCard";
import { LocalBuzzCard } from "@/components/buzz/LocalBuzzCard";
import { CouponCard } from "@/components/coupon/CouponCard";
import { FilterScreen } from "@/components/filters/FilterScreen";
import { PeekCarousel } from "@/components/home/PeekCarousel";
import { InstallGuide } from "@/components/pwa/InstallGuide";
import { activities as seedActivities, coupons } from "@/lib/data";
import { createDefaultFilters, filterActivities } from "@/lib/filters";
import { selectHomeActivities } from "@/lib/home-selection";
import { localBuzzPosts, sortLocalBuzzNearest } from "@/lib/local-buzz";
import { isActivityHidden, isCouponHidden } from "@/lib/hides";
import type { Activity, Coupon } from "@/lib/types";
import { useHiddenKeys } from "@/store/hides";
import { filterCoupons, useCouponFilters } from "@/store/coupon-filters";
import { useDiscoveryFilters } from "@/store/discovery-filters";
import { useUiState } from "@/store/ui-state";

const HOME_ACTIVITY_PREVIEW = 4;
const HOME_COUPON_PREVIEW = 4;

const emptySubscribe = () => () => {};

export function HomeDiscovery({
  title = "What’s happening near you?",
  mode = "home",
}: {
  title?: string;
  mode?: "home" | "full";
}) {
  const router = useRouter();
  const filters = useDiscoveryFilters((s) => s.filters);
  const setFilters = useDiscoveryFilters((s) => s.setFilters);
  const couponFilters = useCouponFilters((s) => s.filters);
  const setCouponFilters = useCouponFilters((s) => s.setFilters);
  const homeScrollY = useUiState((s) => s.homeScrollY);
  const setHomeScrollY = useUiState((s) => s.setHomeScrollY);

  const [filterOpen, setFilterOpen] = useState(false);
  const [filterMode, setFilterMode] = useState<"activity" | "coupon">(
    "activity",
  );
  const [userActivities, setUserActivities] = useState<Activity[]>([]);
  const [userCoupons, setUserCoupons] = useState<Coupon[]>([]);
  const hidden = useHiddenKeys();

  const ready = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (mode !== "home" || homeScrollY <= 0) return;
    const y = homeScrollY;
    requestAnimationFrame(() => window.scrollTo(0, y));
  }, [mode, homeScrollY]);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/activities")
      .then((r) => r.json())
      .then((data: { activities?: Activity[] }) => {
        if (!cancelled) setUserActivities(data.activities ?? []);
      })
      .catch(() => {
        if (!cancelled) setUserActivities([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/coupons")
      .then((r) => r.json())
      .then((data: { coupons?: Coupon[] }) => {
        if (!cancelled) setUserCoupons(data.coupons ?? []);
      })
      .catch(() => {
        if (!cancelled) setUserCoupons([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const allActivities = useMemo(() => {
    const ids = new Set(seedActivities.map((a) => a.id));
    return [...seedActivities, ...userActivities.filter((a) => !ids.has(a.id))].filter(
      (a) => !isActivityHidden(hidden, a),
    );
  }, [userActivities, hidden]);

  const results = useMemo(() => {
    if (!ready) {
      return [] as Array<Activity & { distanceMiles?: number }>;
    }
    return filterActivities(allActivities, filters);
  }, [filters, ready, allActivities]);

  const homeActivities = useMemo(
    () =>
      filters.organiser
        ? results.slice(0, HOME_ACTIVITY_PREVIEW)
        : selectHomeActivities(results, HOME_ACTIVITY_PREVIEW),
    [results, filters.organiser],
  );
  const hasMoreActivities =
    mode === "home" && results.length > homeActivities.length;

  const couponResults = useMemo(
    () =>
      filterCoupons(
        [...coupons, ...userCoupons].filter((c) => !isCouponHidden(hidden, c)),
        couponFilters,
      ),
    [couponFilters, userCoupons, hidden],
  );
  const homeCoupons = couponResults.slice(0, HOME_COUPON_PREVIEW);
  const hasMoreCoupons =
    mode === "home" && couponResults.length > HOME_COUPON_PREVIEW;

  function openActivityFilters() {
    setHomeScrollY(window.scrollY);
    setFilterMode("activity");
    setFilterOpen(true);
  }

  function openCouponFilters() {
    setHomeScrollY(window.scrollY);
    setFilterMode("coupon");
    setFilterOpen(true);
  }

  function showOrganiser(activity: Activity) {
    setFilters({
      ...createDefaultFilters(),
      dateStart: null,
      dateEnd: null,
      timeStartMinutes: null,
      timeEndMinutes: null,
      timePreset: null,
      where: filters.where,
      organiser: {
        id: activity.organisationId,
        name: activity.organisationName,
      },
    });
    if (mode === "home") {
      router.push("/activities");
    } else {
      window.scrollTo({ top: 0 });
    }
  }

  function clearOrganiser() {
    setFilters({ ...createDefaultFilters(), where: filters.where });
  }

  function rememberScroll() {
    setHomeScrollY(window.scrollY);
  }

  return (
    <div className="flex flex-1 flex-col gap-8">
      <section className="space-y-3">
        <h1 className="font-[family-name:var(--font-display)] text-[1.85rem] font-bold leading-tight tracking-tight text-[#14383A] sm:text-[2.25rem]">
          {title}
        </h1>
        {mode === "home" && <InstallGuide />}
      </section>

      <div
        className={
          mode === "home"
            ? "grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start"
            : "contents"
        }
      >
        <div className="flex min-w-0 flex-col gap-8">
          {/* Row 1 — Activities */}
          <section aria-live="polite" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#14383A]">
                  Activities Near You
                </h2>
                <p className="text-xs text-[#6B7C7D]">
                  {results.length} near{" "}
                  {filters.where?.label.split(",")[0] ?? "you"}
                </p>
                {filters.organiser && (
                  <button
                    type="button"
                    data-testid="clear-organiser"
                    aria-label={`Clear filter: ${filters.organiser.name}`}
                    onClick={clearOrganiser}
                    className="mt-2 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#E8F4F4] px-3 text-sm font-semibold text-[#167C80] hover:bg-[#D7ECEC]"
                  >
                    By {filters.organiser.name}
                    <X className="size-4" />
                  </button>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="open-activity-filters"
                  className="min-h-11 rounded-full border border-[#167C80] px-4 text-sm font-semibold text-[#167C80] hover:bg-[#E8F4F4]"
                  onClick={openActivityFilters}
                >
                  Filter
                </button>
                <Link
                  href="/activities/new"
                  data-testid="activity-post"
                  className="inline-flex min-h-11 items-center rounded-full bg-[#167C80] px-4 text-sm font-semibold text-white hover:bg-[#126568]"
                >
                  Post
                </Link>
              </div>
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
                  className="mt-4 min-h-11 text-sm font-semibold text-[#167C80] underline"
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
                    onContinueBeyond={() => {
                      rememberScroll();
                      router.push("/activities");
                    }}
                    renderItem={(activity) => (
                      <div
                        onClickCapture={rememberScroll}
                        onKeyDownCapture={rememberScroll}
                      >
                        <ActivityCard
                          onOrganiserClick={showOrganiser}
                          activity={activity}
                          where={filters.where}
                          distanceMiles={activity.distanceMiles}
                        />
                      </div>
                    )}
                  />
                </div>
                <div className="hidden gap-4 overflow-x-auto pb-1 md:flex lg:grid lg:grid-cols-2 lg:overflow-visible xl:grid-cols-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {homeActivities.map((activity) => (
                    <div
                      key={activity.id}
                      className="w-[min(22rem,70%)] shrink-0 lg:w-auto"
                      onClickCapture={rememberScroll}
                    >
                      <ActivityCard
                        onOrganiserClick={showOrganiser}
                        activity={activity}
                        where={filters.where}
                        distanceMiles={activity.distanceMiles}
                      />
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="grid gap-3 lg:grid-cols-2">
                {results.map((activity) => (
                  <ActivityCard
                    onOrganiserClick={showOrganiser}
                    key={activity.id}
                    activity={activity}
                    where={filters.where}
                    distanceMiles={activity.distanceMiles}
                  />
                ))}
              </div>
            )}
          </section>

          {/* Row 2 — Coupons */}
          {mode === "home" && (
            <section className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#14383A]">
                    Coupons Near You
                  </h2>
                  <p className="text-xs text-[#6B7C7D]">
                    {couponResults.length} near{" "}
                    {couponFilters.where?.label.split(",")[0] ?? "you"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    data-testid="open-coupon-filters"
                    className="min-h-11 rounded-full border border-[#167C80] px-4 text-sm font-semibold text-[#167C80] hover:bg-[#E8F4F4]"
                    onClick={openCouponFilters}
                  >
                    Filter
                  </button>
                  <Link
                    href="/coupons/new"
                    data-testid="coupon-post"
                    className="inline-flex min-h-11 items-center rounded-full bg-[#167C80] px-4 text-sm font-semibold text-white hover:bg-[#126568]"
                  >
                    Post
                  </Link>
                </div>
              </div>

              {couponResults.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#C9DADB] bg-white/70 px-4 py-8 text-center text-sm text-[#5A6A6B]">
                  No coupons match these filters yet.
                </div>
              ) : (
                <>
                  <div className="md:hidden">
                    <PeekCarousel
                      key={homeCoupons.map((c) => c.id).join("|")}
                      items={homeCoupons}
                      getKey={(c) => c.id}
                      hasMore={hasMoreCoupons}
                      continueLabel="More nearby coupons"
                      onContinueBeyond={() => {
                        rememberScroll();
                        router.push("/coupons");
                      }}
                      renderItem={(coupon) => <CouponCard coupon={coupon} />}
                    />
                  </div>
                  <div className="hidden gap-4 overflow-x-auto pb-1 md:flex lg:grid lg:grid-cols-2 lg:overflow-visible xl:grid-cols-2 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {homeCoupons.map((coupon) => (
                      <div
                        key={coupon.id}
                        className="w-[min(22rem,70%)] shrink-0 lg:w-auto"
                      >
                        <CouponCard coupon={coupon} />
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
          )}
        </div>

        {mode === "home" && (
          <aside className="space-y-3 lg:sticky lg:top-20">
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#14383A]">
                Local Buzz
              </h2>
              <p className="text-xs text-[#6B7C7D]">
                Good news stories near you
              </p>
            </div>
            <div className="space-y-3">
              {sortLocalBuzzNearest(localBuzzPosts, filters.where)
                .slice(0, 3)
                .map((post) => (
                  <LocalBuzzCard key={post.id} post={post} />
                ))}
            </div>
            <Link
              href="/local-buzz"
              className="inline-flex min-h-11 items-center rounded-full border border-[#167C80] px-4 text-sm font-semibold text-[#167C80] hover:bg-[#E8F4F4]"
            >
              See all
            </Link>
          </aside>
        )}
      </div>

      <FilterScreen
        open={filterOpen}
        mode={filterMode}
        activityFilters={filters}
        onActivityChange={setFilters}
        couponFilters={couponFilters}
        onCouponChange={setCouponFilters}
        onClose={() => setFilterOpen(false)}
        onShowResults={() => setFilterOpen(false)}
      />
    </div>
  );
}
