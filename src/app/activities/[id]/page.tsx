import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActivityDetail } from "@/components/activity/ActivityDetail";
import { AppShell } from "@/components/layout/AppShell";
import { resolveRelatedCoupon } from "@/lib/coupon-links";
import { activities, activityPath, categoryName, couponPath } from "@/lib/data";
import { formatOccurrenceLabel } from "@/lib/filters";
import { resolveActivity } from "@/lib/resolve-activity";

export function generateStaticParams() {
  return activities
    .filter((a) => a.published)
    .flatMap((a) => [{ id: a.slug }, { id: a.id }]);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const activity = await resolveActivity(id);
  if (!activity || !activity.published) {
    return { title: "Activity not found" };
  }
  const when = formatOccurrenceLabel(activity);
  const categories = activity.categoryIds.map(categoryName).join(", ");
  const description = [
    activity.suitableForText,
    when,
    activity.organisationName,
    categories,
    activity.keywords.slice(0, 6).join(", "),
  ]
    .filter(Boolean)
    .join(" · ")
    .slice(0, 160);

  const path = activityPath(activity);
  return {
    title: `${activity.name} | My Hood Circle`,
    description:
      description || `${activity.name} on My Hood Circle — local activity details.`,
    alternates: { canonical: path },
    openGraph: {
      title: activity.name,
      description:
        description || `${activity.name} organised by ${activity.organisationName}`,
      type: "website",
      url: path,
    },
    robots: { index: true, follow: true },
  };
}

export default async function ActivityByIdOrSlugPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const activity = await resolveActivity(id);
  if (!activity || !activity.published) notFound();

  const coupon = await resolveRelatedCoupon(activity);
  return (
    <AppShell>
      <ActivityDetail
        activity={activity}
        relatedCoupon={
          coupon
            ? {
                title: coupon.title,
                merchantName: coupon.merchantName,
                href: couponPath(coupon),
              }
            : undefined
        }
      />
    </AppShell>
  );
}
