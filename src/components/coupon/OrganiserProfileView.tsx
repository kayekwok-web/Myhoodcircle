"use client";

import { domainBadge } from "@/lib/organiser-types";
import { ExternalLink } from "lucide-react";
import { ActivityBackLink } from "@/components/activity/ActivityBackLink";
import { CouponCard } from "@/components/coupon/CouponCard";
import { Avatar } from "@/components/ui/Avatar";
import { HeartButton } from "@/components/ui/HeartButton";
import { SAFE_LINK_REL, safeHttpUrl } from "@/lib/links";
import { OrganiserHideWarning } from "@/components/organiser/OrganiserHideWarning";
import { isCouponHidden } from "@/lib/hides";
import { MAX_ORGANISER_LINKS, type OrganiserProfile } from "@/lib/organisers";
import type { Coupon } from "@/lib/types";
import { useHiddenKeys } from "@/store/hides";

export function OrganiserProfileView({
  profile,
  coupons,
  hiddenBy,
}: {
  profile: OrganiserProfile;
  coupons: Coupon[];
  hiddenBy?: number | null;
}) {
  const hidden = useHiddenKeys();
  const today = new Date().toLocaleDateString("en-CA");
  const all = coupons.filter((c) => !isCouponHidden(hidden, c));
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

      {hiddenBy != null && <OrganiserHideWarning count={hiddenBy} />}

      <header className="flex items-start gap-4">
        {profile.avatarUrl !== undefined && (
          <Avatar name={profile.name} src={profile.avatarUrl} size={72} />
        )}
        <div className="min-w-0 space-y-2">
          <h1 className="break-words font-[family-name:var(--font-display)] text-3xl font-bold leading-tight text-[#14383A]">
            {profile.name}
            {profile.domain && (
              <span className="ml-2 align-middle text-base font-medium text-[#167C80]">
                {domainBadge(profile.domain)}
              </span>
            )}
          </h1>
          {profile.bio && (
            <p className="whitespace-pre-line break-words text-base text-[#4A5C5D]">
              {profile.bio}
            </p>
          )}
        </div>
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
                  rel={SAFE_LINK_REL}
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
