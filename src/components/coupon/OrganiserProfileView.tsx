"use client";

import { ExternalLink } from "lucide-react";
import { ActivityBackLink } from "@/components/activity/ActivityBackLink";
import { CouponCard } from "@/components/coupon/CouponCard";
import { HeartButton } from "@/components/ui/HeartButton";
import { safeHttpUrl } from "@/lib/links";
import {
  MAX_ORGANISER_LINKS,
  couponsByOrganiser,
  type OrganiserProfile,
} from "@/lib/organisers";

export function OrganiserProfileView({ profile }: { profile: OrganiserProfile }) {
  const today = new Date().toLocaleDateString("en-CA");
  const all = couponsByOrganiser(profile.slug);
  const isActive = (c: { validUntil?: string }) =>
    !c.validUntil || c.validUntil >= today;
  const profileCoupons = [...all.filter(isActive), ...all.filter((c) => !isActive(c))];
  const links = profile.links
    .slice(0, MAX_ORGANISER_LINKS)
    .map((l) => ({ label: l.label, href: safeHttpUrl(l.url) }))
    .filter((l): l is { label: string; href: string } => l.href !== null);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ActivityBackLink label="Back" fallbackHref="/coupons" />
        <HeartButton favouriteKey={`organiser:${profile.slug}`} label={profile.name} />
      </div>

      <header className="space-y-2">
        <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold leading-tight text-[#14383A]">
          {profile.name}
        </h1>
        <p className="text-base text-[#4A5C5D]">{profile.bio}</p>
      </header>

      {links.length > 0 && (
        <section aria-label="Links" className="space-y-2">
          <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#14383A]">
            Links
          </h2>
          <ul className="flex flex-wrap gap-2">
            {links.map((l) => (
              <li key={l.href}>
                <a
                  href={l.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#167C80] px-4 text-sm font-semibold text-[#167C80] hover:bg-[#E8F4F4]"
                >
                  {l.label}
                  <ExternalLink className="size-3.5" />
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Coupons" className="space-y-3">
        <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#14383A]">
          Coupons
        </h2>
        {profileCoupons.length === 0 ? (
          <p className="text-sm text-[#5A6A6B]">No coupons yet.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {profileCoupons.map((c) => (
              <CouponCard key={c.id} coupon={c} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
