import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CouponDetail } from "@/components/coupon/CouponDetail";
import { AppShell } from "@/components/layout/AppShell";
import {
  getCouponForTester,
  resolveCoupon,
  resolveRelatedActivity,
} from "@/lib/coupon-links";
import { currentViewerIsTester } from "@/lib/tester-view";
import { activityPath, couponPath } from "@/lib/data";

/** Published coupons for everyone; drafts only for authorised testers. */
async function loadViewable(id: string) {
  const found = await resolveCoupon(id);
  if (found) return found;
  if (await currentViewerIsTester()) return getCouponForTester(id);
  return undefined;
}

/** Drafts are visible to authorised testers, so these pages are rendered per request. */
export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const coupon = await loadViewable(id);
  if (!coupon) return { title: "Coupon not found" };
  const path = couponPath(coupon);
  return {
    title: `${coupon.title} | My Hood Circle`,
    description: `${coupon.offer} — ${coupon.merchantName}`.slice(0, 160),
    alternates: { canonical: path },
    openGraph: {
      title: coupon.title,
      description: coupon.offer,
      type: "website",
      url: path,
    },
    robots: coupon.draft ? { index: false, follow: false } : undefined,
  };
}

export default async function CouponPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const coupon = await loadViewable(id);
  if (!coupon) notFound();
  const activity = await resolveRelatedActivity(coupon);
  return (
    <AppShell>
      <CouponDetail
        coupon={coupon}
        relatedActivity={
          activity && activity.published
            ? {
                name: activity.name,
                organisationName: activity.organisationName,
                href: activityPath(activity),
              }
            : undefined
        }
      />
    </AppShell>
  );
}
