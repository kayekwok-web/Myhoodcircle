"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { ActivityCard } from "@/components/activity/ActivityCard";
import { LocalBuzzCard } from "@/components/buzz/LocalBuzzCard";
import { CouponCard } from "@/components/coupon/CouponCard";
import { FilterScreen } from "@/components/filters/FilterScreen";
import { BannerCarousel } from "@/components/home/BannerCarousel";
import { PeekCarousel } from "@/components/home/PeekCarousel";
import { InstallGuide } from "@/components/pwa/InstallGuide";
import { promoBanners } from "@/lib/banners";
import { activities as seedActivities, coupons } from "@/lib/data";
import { createDefaultFilters, filterActivities } from "@/lib/filters";
import { selectHomeActivities } from "@/lib/home-selection";
import {
  localBuzzPosts,
  sortLocalBuzzNearest,
} from "@/lib/local-buzz";
import type { Activity } from "@/lib/types";
import {
  filterCoupons,
  useCouponFilters,
} from "@/store/coupon-filters";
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
  const [activityPostOpen, setActivityPostOpen] = useState(false);
  const [couponPostOpen, setCouponPostOpen] = useState(false);
  const [userActivities, setUserActivities] = useState<Activity[]>([]);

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

  const allActivities = useMemo(() => {
    const ids = new Set(seedActivities.map((a) => a.id));
    return [
      ...seedActivities,
      ...userActivities.filter((a) => !ids.has(a.id)),
    ];
  }, [userActivities]);

  const results = useMemo(() => {
    if (!ready) {
      return [] as Array<Activity & { distanceMiles?: number }>;
    }
    return filterActivities(allActivities, filters);
  }, [filters, ready, allActivities]);

  const homeActivities = useMemo(
    () => selectHomeActivities(results, HOME_ACTIVITY_PREVIEW),
    [results],
  );
  const hasMoreActivities =
    mode === "home" && results.length > homeActivities.length;

  const couponResults = useMemo(
    () => filterCoupons(coupons, couponFilters),
    [couponFilters],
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

      {mode === "home" && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
            Nearby
          </h2>
          <BannerCarousel banners={promoBanners} />
        </section>
      )}

      {/* Row 1 — Activities */}
      <section aria-live="polite" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#14383A]">
              Activities Near You
            </h2>
            <p className="text-sm text-[#6B7C7D]">
              {results.length} near {filters.where?.label.split(",")[0] ?? "you"}
            </p>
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
            <div className="relative">
              <button
                type="button"
                data-testid="activity-post"
                className="min-h-11 rounded-full border border-[#167C80] bg-white px-4 text-sm font-semibold text-[#167C80] hover:bg-[#E8F4F4]"
                aria-expanded={activityPostOpen}
                aria-haspopup="menu"
                onClick={() => {
                  setCouponPostOpen(false);
                  setActivityPostOpen((open) => !open);
                }}
              >
                Post
              </button>
              {activityPostOpen && (
                <div
                  role="menu"
                  className="absolute right-0 z-10 mt-2 min-w-[13rem] rounded-xl border border-[#E3EEEE] bg-white p-1 shadow-sm"
                >
                  <Link
                    role="menuitem"
                    href="/activities/new"
                    className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-[#14383A] hover:bg-[#F0F7F7]"
                    onClick={() => setActivityPostOpen(false)}
                  >
                    Create an activity
                  </Link>
                </div>
              )}
            </div>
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
                      activity={activity}
                      where={filters.where}
                      distanceMiles={activity.distanceMiles}
                    />
                  </div>
                )}
              />
            </div>
            <div className="hidden gap-4 overflow-x-auto pb-1 md:flex lg:grid lg:grid-cols-2 lg:overflow-visible xl:grid-cols-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {homeActivities.map((activity) => (
                <div
                  key={activity.id}
                  className="w-[min(22rem,70%)] shrink-0 lg:w-auto"
                  onClickCapture={rememberScroll}
                >
                  <ActivityCard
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
                key={activity.id}
                activity={activity}
                where={filters.where}
                distanceMiles={activity.distanceMiles}
              />
            ))}
          </div>
        )}
      </section>

      {/* Local Buzz — nearest UK feel-good posts */}
      {mode === "home" && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#14383A]">
                Local Buzz
              </h2>
              <p className="text-sm text-[#6B7C7D]">
                Feel-good stories · monthly UK vote · Christmas award
              </p>
            </div>
            <Link
              href="/local-buzz"
              className="min-h-11 rounded-full border border-[#167C80] px-4 text-sm font-semibold text-[#167C80] hover:bg-[#E8F4F4]"
            >
              See all
            </Link>
          </div>
          <div className="space-y-3">
            {sortLocalBuzzNearest(localBuzzPosts, filters.where)
              .slice(0, 3)
              .map((post) => (
                <LocalBuzzCard key={post.id} post={post} />
              ))}
          </div>
        </section>
      )}

      {/* Row 2 — Coupons */}
      {mode === "home" && (
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#14383A]">
                Coupons Near You
              </h2>
              <p className="text-sm text-[#6B7C7D]">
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
              <div className="relative">
                <button
                  type="button"
                  data-testid="coupon-post"
                  className="min-h-11 rounded-full border border-[#167C80] bg-white px-4 text-sm font-semibold text-[#167C80] hover:bg-[#E8F4F4]"
                  aria-expanded={couponPostOpen}
                  aria-haspopup="menu"
                  onClick={() => {
                    setActivityPostOpen(false);
                    setCouponPostOpen((open) => !open);
                  }}
                >
                  Post
                </button>
                {couponPostOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 z-10 mt-2 min-w-[13rem] rounded-xl border border-[#E3EEEE] bg-white p-1 shadow-sm"
                  >
                    <Link
                      role="menuitem"
                      href="/post"
                      className="block rounded-lg px-3 py-2.5 text-sm font-semibold text-[#14383A] hover:bg-[#F0F7F7]"
                      onClick={() => setCouponPostOpen(false)}
                    >
                      Post a coupon
                    </Link>
                  </div>
                )}
              </div>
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
              <div className="hidden gap-4 overflow-x-auto pb-1 md:flex lg:grid lg:grid-cols-2 lg:overflow-visible xl:grid-cols-3 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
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
