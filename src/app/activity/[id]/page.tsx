import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ActivityActions } from "@/components/activity/ActivityActions";
import { ActivityQr } from "@/components/activity/ActivityQr";
import { AgeRules } from "@/components/activity/AgeRules";
import { PlaceList } from "@/components/activity/PlaceList";
import { UsefulLinks } from "@/components/activity/UsefulLinks";
import { AppShell } from "@/components/layout/AppShell";
import {
  activityPath,
  categoryName,
  getActivityByIdOrSlug,
} from "@/lib/data";
import {
  formatAgeLabel,
  formatOccurrenceLabel,
  formatRepeatLabel,
} from "@/lib/filters";
import { featureFlags } from "@/lib/feature-flags";
import { Badge } from "@/components/ui/badge";

export default async function ActivityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const activity = getActivityByIdOrSlug(id);
  if (!activity || !activity.published) notFound();

  const path = activityPath(activity);
  const when = formatOccurrenceLabel(activity);
  const age = formatAgeLabel(activity);
  const repeat = formatRepeatLabel(activity);

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#167C80]"
          >
            <ArrowLeft className="size-4" />
            Back
          </Link>
          <ActivityActions
            activityId={activity.id}
            name={activity.name}
            path={path}
          />
        </div>

        <header className="space-y-2">
          <p className="text-sm font-medium text-[#F28C5B]">
            {activity.organisationName}
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold leading-tight text-[#14383A]">
            {activity.name}
          </h1>
          {when && (
            <p className="text-base font-semibold text-[#167C80]">{when}</p>
          )}
          <div className="flex flex-wrap gap-2 text-sm text-[#4A5C5D]">
            {age && <span>{age}</span>}
            {repeat && <span>· {repeat}</span>}
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1">
            {activity.categoryIds.map((cid) => (
              <Badge
                key={cid}
                variant="secondary"
                className="bg-[#E8F4F4] text-[#167C80]"
              >
                {categoryName(cid)}
              </Badge>
            ))}
          </div>
        </header>

        {activity.keywords.length > 0 && (
          <section>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
              Highlights
            </h2>
            <p className="text-[#14383A]">{activity.keywords.join(" · ")}</p>
          </section>
        )}

        {activity.ageRules.length > 0 && (
          <section>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
              Age & pricing
            </h2>
            <AgeRules rules={activity.ageRules} />
          </section>
        )}

        {activity.suitableForText && (
          <section>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
              Suitable for
            </h2>
            <p className="text-sm text-[#4A5C5D]">{activity.suitableForText}</p>
          </section>
        )}

        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
            Useful locations
          </h2>
          <p className="mb-3 text-sm text-[#5A6A6B]">
            Each place has its own Directions button. MHC shows where to go —
            your maps app handles navigation.
          </p>
          <PlaceList places={activity.places} />
          {!featureFlags.ROUTE_FEATURE_ENABLED && (
            <p className="mt-3 text-xs text-[#8A9A9B]">
              Route drawing and trail ordering are not part of Phase 1.
            </p>
          )}
        </section>

        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
            Useful links
          </h2>
          <UsefulLinks links={activity.links} />
        </section>

        <ActivityQr path={path} title={activity.name} />
      </div>
    </AppShell>
  );
}
