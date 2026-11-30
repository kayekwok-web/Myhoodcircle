"use client";

import { CalendarDays, MapPin, Ticket } from "lucide-react";
import { ActivityBackLink } from "@/components/activity/ActivityBackLink";
import Link from "next/link";
import { CouponShareButton } from "@/components/coupon/CouponShareButton";
import { HideButton } from "@/components/hide/HideButton";
import { ReportButton } from "@/components/hide/ReportButton";
import { HeartButton } from "@/components/ui/HeartButton";
import { RelatedItemLink } from "@/components/ui/RelatedItemLink";
import { organiserPath } from "@/lib/organisers";
import { couponPath } from "@/lib/data";
import { couponOrganiserId } from "@/lib/hides";
import type { Coupon } from "@/lib/types";

export interface RelatedActivity {
  name: string;
  organisationName: string;
  href: string;
}

export function CouponDetail({
  coupon,
  relatedActivity,
}: {
  coupon: Coupon;
  relatedActivity?: RelatedActivity;
}) {
  const today = new Date().toLocaleDateString("en-CA");
  const expired = Boolean(coupon.validUntil && coupon.validUntil < today);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ActivityBackLink label="Back to Coupons" fallbackHref="/coupons" />
        <div className="flex items-start gap-2">
          <HeartButton favouriteKey={`coupon:${coupon.id}`} label={coupon.title} />
          <CouponShareButton
            title={coupon.title}
            path={couponPath(coupon)}
            variant="detail"
          />
          <HideButton
            kind="coupon"
            itemId={coupon.id}
            organiserId={couponOrganiserId(coupon)}
            organiserName={coupon.merchantName}
          />
          <ReportButton kind="coupon" itemId={coupon.id} />
        </div>
      </div>

      <header className="space-y-2">
        {coupon.organiserSlug ? (
          <Link
            href={organiserPath(coupon.organiserSlug)}
            className="inline-flex min-h-8 items-center text-sm font-medium text-[#F28C5B] underline decoration-dotted underline-offset-2"
          >
            {coupon.merchantName}
          </Link>
        ) : (
          <p className="text-sm font-medium text-[#F28C5B]">
            {coupon.merchantName}
          </p>
        )}
        <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold leading-tight text-[#14383A]">
          {coupon.title}
        </h1>
        {coupon.distanceMiles !== undefined && (
          <p className="inline-flex items-center gap-1.5 text-sm text-[#4A5C5D]">
            <MapPin className="size-4" />
            {coupon.distanceMiles} mi away
          </p>
        )}
      </header>

      <section
        aria-label="Offer"
        className="flex items-start gap-3 rounded-2xl border border-[#E3EEEE] bg-white p-4 shadow-[0_8px_24px_rgba(22,124,128,0.05)]"
      >
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[#FFF1E8] text-[#F28C5B]">
          <Ticket className="size-5" />
        </span>
        <div className="space-y-2">
          <p className="text-base text-[#14383A]">{coupon.offer}</p>
          {coupon.otherTerms && (
            <p className="whitespace-pre-wrap text-sm text-[#14383A]">{coupon.otherTerms}</p>
          )}
          {coupon.validUntil && (
            <p
              className={
                expired
                  ? "text-sm font-semibold text-red-600"
                  : "text-sm text-[#5A6A6B]"
              }
            >
              {expired
                ? `Expired on ${coupon.validUntil}`
                : `Valid until ${coupon.validUntil}`}
            </p>
          )}
        </div>
      </section>

      {relatedActivity && (
        <RelatedItemLink
          heading="Activity"
          title={relatedActivity.name}
          subtitle={relatedActivity.organisationName}
          href={relatedActivity.href}
          icon={<CalendarDays className="size-5" />}
        />
      )}
    </div>
  );
}
