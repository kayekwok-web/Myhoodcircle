"use client";

import { Logo } from "@/components/brand/Logo";
import { CouponCard } from "@/components/coupon/CouponCard";
import { AppShell } from "@/components/layout/AppShell";
import { coupons } from "@/lib/data";
import { useDiscoveryFilters } from "@/store/discovery-filters";

export default function CouponsPage() {
  const where = useDiscoveryFilters((s) => s.filters.where);

  return (
    <AppShell>
      <div className="space-y-5">
        <Logo />
        <header>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Coupons
          </h1>
          <p className="mt-2 text-sm text-[#5A6A6B]">
            Nearby offers from local merchants
            {where ? ` near ${where.label.split(",")[0]}` : ""}. Card details
            are never stored in MHC — wallet top-ups go through Stripe.
          </p>
        </header>

        <ul className="space-y-3">
          {coupons.map((coupon) => (
            <li key={coupon.id}>
              <CouponCard coupon={coupon} />
            </li>
          ))}
        </ul>
      </div>
    </AppShell>
  );
}
