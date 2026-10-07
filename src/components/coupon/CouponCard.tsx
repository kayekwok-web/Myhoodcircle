import { Ticket } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { Coupon } from "@/lib/types";

export function CouponCard({ coupon }: { coupon: Coupon }) {
  return (
    <article className="h-full rounded-2xl border border-[#E3EEEE] bg-white p-4 shadow-[0_8px_24px_rgba(22,124,128,0.05)]">
      <div className="flex items-start gap-3">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[#FFF1E8] text-[#F28C5B]">
          <Ticket className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-semibold text-[#14383A]">{coupon.title}</h3>
            <Badge
              className={
                coupon.type === "surprise"
                  ? "bg-[#F28C5B] text-white"
                  : "bg-[#167C80] text-white"
              }
            >
              {coupon.type === "surprise" ? "Surprise" : "Ongoing"}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-[#5A6A6B]">
            {coupon.merchantName}
            {coupon.distanceMiles !== undefined
              ? ` · ${coupon.distanceMiles} mi`
              : ""}
          </p>
          <p className="mt-2 text-sm text-[#14383A]">{coupon.offer}</p>
          {coupon.validUntil && (
            <p className="mt-2 text-xs text-[#8A9A9B]">
              Valid until {coupon.validUntil}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
