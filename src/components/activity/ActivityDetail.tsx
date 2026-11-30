import { ActivityActions } from "@/components/activity/ActivityActions";
import { ActivityExtras } from "@/components/activity/ActivityExtras";
import { ActivityBackLink } from "@/components/activity/ActivityBackLink";
import { ActivityQr } from "@/components/activity/ActivityQr";
import { ActivitySourcePanel } from "@/components/activity/ActivitySourcePanel";
import { AgeRules } from "@/components/activity/AgeRules";
import { PlaceList } from "@/components/activity/PlaceList";
import { ActivityPinsMapLazy } from "@/components/map/ActivityPinsMapLazy";
import { Ticket } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { sendBadgeHint, sendBadgeLabel } from "@/lib/send-access";
import { RelatedItemLink } from "@/components/ui/RelatedItemLink";
import { accessibilityLabel } from "@/lib/accessibility";
import { activityPath, categoryName } from "@/lib/data";
import {
  formatAgeLabel,
  formatOccurrenceLabel,
  formatRepeatLabel,
} from "@/lib/filters";
import { primaryPlace } from "@/lib/geo";
import { domainBadge } from "@/lib/organiser-types";
import type { Activity } from "@/lib/types";

export interface RelatedCoupon {
  title: string;
  merchantName: string;
  href: string;
}

export function ActivityDetail({
  activity,
  relatedCoupon,
}: {
  activity: Activity;
  relatedCoupon?: RelatedCoupon;
}) {
  const path = activityPath(activity);
  const when = formatOccurrenceLabel(activity);
  const age = formatAgeLabel(activity);
  const repeat = formatRepeatLabel(activity);
  const place = primaryPlace(activity.places);
  const hasCoords = activity.places.some(
    (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng),
  );
  const description =
    activity.description ||
    activity.suitableForText ||
    (activity.keywords.length
      ? `${activity.name} features ${activity.keywords.join(", ").toLowerCase()}.`
      : null);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ActivityBackLink />
        <ActivityActions activity={activity} path={path} />
      </div>

      <header className="space-y-2">
        <p className="text-sm font-medium text-[#F28C5B]">
          {activity.organisationName}
          {activity.organiser?.domain && (
            <span className="ml-2 text-[#167C80]" data-testid="organiser-domain">
              {domainBadge(activity.organiser.domain)}
            </span>
          )}
        </p>
        {activity.cancelledAt && (
          <p
            role="status"
            data-testid="cancelled-banner"
            className="rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700"
          >
            This activity has been cancelled.
          </p>
        )}
        <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold leading-tight text-[#14383A]">
          {activity.name}
        </h1>
        {when && (
          <p className="text-base font-semibold text-[#167C80]">{when}</p>
        )}
        {place && (
          <p className="text-sm text-[#4A5C5D]">
            {[
              place.address?.toLowerCase().startsWith(place.name.toLowerCase()) ? "" : place.name,
              place.address,
              place.address?.includes(place.postcode ?? "\u0000") ? "" : place.postcode,
              activity.locationDetail,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        <div className="flex flex-wrap gap-2 text-sm text-[#4A5C5D]">
          {age && <span>{age}</span>}
          {repeat && <span>{age ? "· " : ""}{repeat}</span>}
        </div>
        <div className="flex flex-wrap gap-1.5 pt-1">
          {sendBadgeLabel(activity.sendAccess) && (
            <Badge
              data-testid="send-badge"
              className="bg-[#14383A] text-white"
              title={sendBadgeHint(activity.sendAccess) ?? undefined}
            >
              {sendBadgeLabel(activity.sendAccess)}
            </Badge>
          )}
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

      {sendBadgeHint(activity.sendAccess) && (
        <p className="text-sm text-[#4A5C5D]">{sendBadgeHint(activity.sendAccess)}</p>
      )}

      {relatedCoupon && (
        <RelatedItemLink
          heading="Coupon"
          title={relatedCoupon.title}
          subtitle={relatedCoupon.merchantName}
          href={relatedCoupon.href}
          icon={<Ticket className="size-5" />}
        />
      )}

      {description && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
            Description
          </h2>
          <p className="text-sm leading-relaxed text-[#4A5C5D]">{description}</p>
        </section>
      )}

      <ActivityExtras activity={activity} />

      {(activity.highlights || activity.keywords.length > 0) && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
            Highlights
          </h2>
          {activity.highlights && <p className="text-[#14383A]">{activity.highlights}</p>}
          {activity.keywords.length > 0 && <p className="text-[#14383A]">{activity.keywords.join(" · ")}</p>}
        </section>
      )}

      {activity.recurrence && activity.occurrences.length > 0 && (
        <section data-testid="upcoming-dates">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">Upcoming dates</h2>
          <ul className="space-y-1 text-sm text-[#4A5C5D]">
            {activity.occurrences.map((o) => (
              <li key={o.id}>
                <span className="font-medium text-[#14383A]">
                  {new Date(o.startsAt).toLocaleString("en-GB", {
                    dateStyle: "full",
                    timeStyle: "short",
                    timeZone: "Europe/London",
                  })}
                </span>
                {o.added && <span className="ml-2 rounded-full bg-[#E8F4F4] px-2 py-0.5 text-xs text-[#167C80]">Extra date</span>}
                {o.changed && !o.added && (
                  <span className="ml-2 rounded-full bg-[#FFF4EC] px-2 py-0.5 text-xs text-[#B5532A]">Changed</span>
                )}
                {o.locationLabel ? ` · ${o.locationLabel}` : ""}
              </li>
            ))}
          </ul>
        </section>
      )}

      {(activity.ageRules.length > 0 || age) && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
            Ages &amp; price bands
          </h2>
          {age && (
            <p className="mb-2 text-sm text-[#4A5C5D]">Age range: {age}</p>
          )}
          {activity.ageRules.length > 0 ? (
            <AgeRules rules={activity.ageRules} />
          ) : (
            <p className="text-sm text-[#8A9A9B]">No separate price bands listed.</p>
          )}
        </section>
      )}

      {activity.suitableForText && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
            Target / suitable for
          </h2>
          <p className="text-sm text-[#4A5C5D]">{activity.suitableForText}</p>
        </section>
      )}

      {activity.tags.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
            Accessibility &amp; more
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {activity.tags.map((tag) => (
              <Badge
                key={tag}
                variant="outline"
                className="border-[#D7E4E5] text-[#14383A]"
              >
                {accessibilityLabel(tag)}
              </Badge>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
          Map &amp; locations
        </h2>
        <p className="mb-3 text-sm text-[#5A6A6B]">
          Each place has its own Directions button. MHC shows where to go —
          your maps app handles navigation.
        </p>
        {hasCoords ? (
          <ActivityPinsMapLazy places={activity.places} />
        ) : (
          <PlaceList places={activity.places} />
        )}
      </section>

      <ActivitySourcePanel
        activityName={activity.name}
        organisationName={activity.organisationName}
        links={activity.links}
      />

      <ActivityQr path={path} title={activity.name} />
    </div>
  );
}
