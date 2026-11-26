import { Ticket } from "lucide-react";
import Link from "next/link";
import { HeartButton } from "@/components/ui/HeartButton";
import { CouponShareButton } from "@/components/coupon/CouponShareButton";
import { couponPath } from "@/lib/data";
import { organiserPath } from "@/lib/organisers";
import type { Coupon } from "@/lib/types";

export function CouponCard({ coupon }: { coupon: Coupon }) {
  const path = couponPath(coupon);
  return (
    <article className="relative h-full rounded-2xl border border-[#E3EEEE] bg-white p-4 shadow-[0_8px_24px_rgba(22,124,128,0.05)] transition hover:border-[#167C80]/40">
      <div className="flex items-start gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[#FFF1E8] text-[#F28C5B]">
          <Ticket className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-semibold text-[#14383A]">
            <Link
              href={path}
              data-testid={`coupon-${coupon.id}`}
              className="after:absolute after:inset-0 after:content-[''] hover:text-[#167C80]"
            >
              {coupon.title}
            </Link>
          </h3>
          <p className="mt-0.5 flex items-center text-sm text-[#5A6A6B]">
            {coupon.organiserSlug ? (
              <Link
                href={organiserPath(coupon.organiserSlug)}
                data-testid={`organiser-link-${coupon.id}`}
                aria-label={`View ${coupon.merchantName} profile`}
                className="relative z-10 flex min-h-8 items-center underline decoration-dotted underline-offset-2 hover:text-[#167C80]"
              >
                {coupon.merchantName}
              </Link>
            ) : (
              <span className="flex min-h-8 items-center">
                {coupon.merchantName}
              </span>
            )}
            {coupon.distanceMiles !== undefined && (
              <span>&nbsp;· {coupon.distanceMiles} mi</span>
            )}
          </p>
          <p className="mt-2 text-sm text-[#14383A]">{coupon.offer}</p>
          {coupon.validUntil && (
            <p className="mt-2 text-xs text-[#8A9A9B]">
              {coupon.validUntil < new Date().toLocaleDateString("en-CA")
                ? "Expired"
                : "Valid until"}{" "}
              {coupon.validUntil}
            </p>
          )}
        </div>
        <div className="flex shrink-0 items-start">
          <HeartButton
            variant="card"
            favouriteKey={`coupon:${coupon.id}`}
            label={coupon.title}
          />
          <CouponShareButton title={coupon.title} path={path} variant="card" />
        </div>
      </div>
    </article>
  );
}
