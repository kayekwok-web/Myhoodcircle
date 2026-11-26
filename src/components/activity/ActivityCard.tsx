"use client";

import { ExternalLink, MapPinned, Share2 } from "lucide-react";
import Link from "next/link";
import {
  formatAgeLabel,
  formatOccurrenceLabel,
  formatRepeatLabel,
  locationLabel,
} from "@/lib/filters";
import { activityPath } from "@/lib/data";
import { SAFE_LINK_REL, safeHref } from "@/lib/links";
import { openMapsForPlace, primaryPlace } from "@/lib/geo";
import type { Activity, SearchLocation } from "@/lib/types";

export function ActivityCard({
  activity,
  where,
  distanceMiles,
  onOrganiserClick,
}: {
  activity: Activity & { distanceMiles?: number };
  where: SearchLocation | null;
  distanceMiles?: number;
  onOrganiserClick?: (activity: Activity) => void;
}) {
  const when = formatOccurrenceLabel(activity);
  const age = formatAgeLabel(activity);
  const repeat = formatRepeatLabel(activity);
  const sourceHref = safeHref(
    activity.links.find((l) => l.type === "event_website")?.url,
  );
  const mapPlace = primaryPlace(
    activity.places.filter(
      (p) => Number.isFinite(p.lat) && Number.isFinite(p.lng),
    ),
  );

  async function onShare() {
    const url = `${window.location.origin}${activityPath(activity)}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: activity.name,
          text: activity.name,
          url,
        });
        return;
      } catch {
        /* cancelled — copy instead */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <article className="rounded-2xl border border-[#D7E4E5] bg-white/90 p-4 shadow-[0_8px_24px_rgba(22,124,128,0.06)] transition hover:border-[#167C80]/40">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Link
            href={activityPath(activity)}
            className="font-[family-name:var(--font-display)] text-lg font-bold leading-snug text-[#14383A] hover:text-[#167C80]"
          >
            {activity.name}
          </Link>
          {onOrganiserClick ? (
            <button
              type="button"
              data-testid={`organiser-${activity.id}`}
              aria-label={`Show all activities by ${activity.organisationName}`}
              onClick={() => onOrganiserClick(activity)}
              className="flex min-h-8 w-fit items-center text-left text-xs text-[#5A6A6B] underline decoration-dotted underline-offset-2 hover:text-[#167C80]"
            >
              {activity.organisationName}
            </button>
          ) : (
            <p className="mt-0.5 text-xs text-[#5A6A6B]">
              {activity.organisationName}
            </p>
          )}
          {when && (
            <p className="mt-1 text-xs font-medium text-[#167C80]">{when}</p>
          )}
        </div>
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            aria-label="Share activity"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              void onShare();
            }}
            className="rounded-full p-2 text-[#6B7C7D] transition hover:bg-[#F0F7F7] hover:text-[#167C80]"
          >
            <Share2 className="size-5" />
          </button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-[#4A5C5D]">
        {age && <span>{age}</span>}
        {repeat && <span>{repeat}</span>}
      </div>

      {activity.keywords.length > 0 && (
        <p className="mt-2 text-xs text-[#5A6A6B]">
          {activity.keywords.join(" · ")}
        </p>
      )}

      <div className="mt-3 flex items-center justify-between gap-3 text-xs">
        <span className="min-w-0 text-[#4A5C5D]">
          {locationLabel(activity, where, distanceMiles ?? activity.distanceMiles)}
        </span>
        <div className="flex shrink-0 items-center gap-3">
          {sourceHref && (
            <a
              href={sourceHref}
              target="_blank"
              rel={SAFE_LINK_REL}
              className="inline-flex min-h-10 items-center gap-1 font-medium text-[#167C80] hover:underline"
            >
              Link
              <ExternalLink className="size-3.5" />
            </a>
          )}
          {mapPlace && (
            <button
              type="button"
              data-testid={`maps-${activity.id}`}
              aria-label={`Directions to ${activity.name}`}
              title="Directions"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                openMapsForPlace(mapPlace);
              }}
              className="inline-flex size-10 items-center justify-center rounded-full bg-[#167C80] text-white shadow-sm transition hover:bg-[#126568]"
            >
              <MapPinned className="size-5" />
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
