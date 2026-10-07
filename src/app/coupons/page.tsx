import { Ticket } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { coupons } from "@/lib/data";

export default function CouponsPage() {
  return (
    <AppShell>
      <div className="space-y-5">
        <Logo />
        <header>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Coupons
          </h1>
          <p className="mt-2 text-sm text-[#5A6A6B]">
            Nearby offers from local merchants. Card details are never stored in
            MHC — wallet top-ups go through Stripe.
          </p>
        </header>

        <ul className="space-y-3">
          {coupons.map((coupon) => (
            <li
              key={coupon.id}
              className="rounded-2xl border border-[#E3EEEE] bg-white p-4 shadow-[0_8px_24px_rgba(22,124,128,0.05)]"
            >
              <div className="flex items-start gap-3">
                <span className="inline-flex size-10 items-center justify-center rounded-full bg-[#FFF1E8] text-[#F28C5B]">
                  <Ticket className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-[#14383A]">
                      {coupon.title}
                    </h2>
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
            </li>
          ))}
        </ul>
      </div>
    </AppShell>
  );
}
