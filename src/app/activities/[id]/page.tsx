import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ActivityDetail } from "@/components/activity/ActivityDetail";
import { AppShell } from "@/components/layout/AppShell";
import { resolveRelatedCoupon } from "@/lib/coupon-links";
import { activityPath, categoryName, couponPath } from "@/lib/data";
import { formatOccurrenceLabel } from "@/lib/filters";
import { resolveActivity } from "@/lib/resolve-activity";
import { currentViewerIsTester } from "@/lib/tester-view";
import { getUserActivityBySlugOrId } from "@/lib/user-activities";

/** Published activities for everyone; drafts only for authorised testers. */
async function loadViewable(id: string) {
  const found = await resolveActivity(id);
  if (found?.published) return found;
  if (await currentViewerIsTester()) {
    return getUserActivityBySlugOrId(id, { includeUnpublished: true });
  }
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
  const activity = await loadViewable(id);
  if (!activity) {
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
    robots: activity.published
      ? { index: true, follow: true }
      : { index: false, follow: false },
  };
}

export default async function ActivityByIdOrSlugPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const activity = await loadViewable(id);
  if (!activity) notFound();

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
