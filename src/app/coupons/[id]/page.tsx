import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CouponDetail } from "@/components/coupon/CouponDetail";
import { AppShell } from "@/components/layout/AppShell";
import { resolveCoupon, resolveRelatedActivity } from "@/lib/coupon-links";
import { activityPath, couponPath, coupons } from "@/lib/data";

export function generateStaticParams() {
  return coupons.flatMap((c) => [{ id: c.slug }, { id: c.id }]);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const coupon = await resolveCoupon(id);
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
  };
}

export default async function CouponPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const coupon = await resolveCoupon(id);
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
