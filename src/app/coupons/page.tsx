"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { CouponCard } from "@/components/coupon/CouponCard";
import { FilterScreen } from "@/components/filters/FilterScreen";
import { AppShell } from "@/components/layout/AppShell";
import { coupons as seedCoupons } from "@/lib/data";
import { isCouponHidden } from "@/lib/hides";
import type { Coupon } from "@/lib/types";
import { useHiddenKeys } from "@/store/hides";
import {
  filterCoupons,
  useCouponFilters,
} from "@/store/coupon-filters";
import { useDiscoveryFilters } from "@/store/discovery-filters";

export default function CouponsPage() {
  const couponFilters = useCouponFilters((s) => s.filters);
  const setCouponFilters = useCouponFilters((s) => s.setFilters);
  const activityFilters = useDiscoveryFilters((s) => s.filters);
  const setActivityFilters = useDiscoveryFilters((s) => s.setFilters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [userCoupons, setUserCoupons] = useState<Coupon[]>([]);
  const hidden = useHiddenKeys();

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

  const coupons = useMemo(
    () =>
      [...seedCoupons, ...userCoupons].filter((c) => !isCouponHidden(hidden, c)),
    [userCoupons, hidden],
  );

  const results = useMemo(
    () => filterCoupons(coupons, couponFilters),
    [coupons, couponFilters],
  );

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-5">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
              Coupons
            </h1>
            <p className="mt-2 text-xs text-[#5A6A6B]">
              Nearby offers from local merchants
              {couponFilters.where
                ? ` near ${couponFilters.where.label.split(",")[0]}`
                : ""}
              . Card details are never stored in MHC.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="min-h-11 rounded-full border border-[#167C80] px-4 text-sm font-semibold text-[#167C80] hover:bg-[#E8F4F4]"
              onClick={() => setFilterOpen(true)}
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
        </header>

        {results.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#C9DADB] px-4 py-10 text-center text-sm text-[#5A6A6B]">
            No coupons match these filters.
          </div>
        ) : (
          <ul className="space-y-3">
            {results.map((coupon) => (
              <li key={coupon.id}>
                <CouponCard coupon={coupon} />
              </li>
            ))}
          </ul>
        )}
      </div>

      <FilterScreen
        open={filterOpen}
        mode="coupon"
        activityFilters={activityFilters}
        onActivityChange={setActivityFilters}
        couponFilters={couponFilters}
        onCouponChange={setCouponFilters}
        onClose={() => setFilterOpen(false)}
        onShowResults={() => setFilterOpen(false)}
      />
    </AppShell>
  );
}
