"use client";

import { ExternalLink, Heart, MapPinned, Share2 } from "lucide-react";
import Link from "next/link";
import { ReportActivityButton } from "@/components/activity/ReportActivityDialog";
import {
  formatAgeLabel,
  formatOccurrenceLabel,
  formatRepeatLabel,
  locationLabel,
} from "@/lib/filters";
import { activityPath } from "@/lib/data";
import { openMapsForPlace, primaryPlace } from "@/lib/geo";
import type { Activity, SearchLocation } from "@/lib/types";
import { useSavedHydrated, useSavedStore } from "@/store/saved";
import { cn } from "@/lib/utils";

export function ActivityCard({
  activity,
  where,
  distanceMiles,
}: {
  activity: Activity & { distanceMiles?: number };
  where: SearchLocation | null;
  distanceMiles?: number;
}) {
  const hydrated = useSavedHydrated();
  const saved = useSavedStore((s) => s.ids.includes(activity.id));
  const toggle = useSavedStore((s) => s.toggle);
  const when = formatOccurrenceLabel(activity);
  const age = formatAgeLabel(activity);
  const repeat = formatRepeatLabel(activity);
  const source = activity.links.find((l) => l.type === "event_website");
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
    <article className="relative rounded-2xl border border-[#D7E4E5] bg-white/90 p-4 pb-12 shadow-[0_8px_24px_rgba(22,124,128,0.06)] transition hover:border-[#167C80]/40">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Link
            href={activityPath(activity)}
            className="font-[family-name:var(--font-display)] text-lg font-bold leading-snug text-[#14383A] hover:text-[#167C80]"
          >
            {activity.name}
          </Link>
          <p className="mt-0.5 text-sm text-[#5A6A6B]">
            {activity.organisationName}
          </p>
          {when && (
            <p className="mt-1 text-sm font-medium text-[#167C80]">{when}</p>
          )}
        </div>
        <div className="flex shrink-0 gap-1">
          <button
            type="button"
            data-testid={`save-${activity.id}`}
            aria-label={
              saved
                ? "Unlike and unsubscribe from updates"
                : "Like and get updates when this changes"
            }
            aria-pressed={saved}
            disabled={!hydrated}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!hydrated) return;
              toggle(activity.id);
            }}
            className="rounded-full p-2 text-[#6B7C7D] transition hover:bg-[#F0F7F7] hover:text-[#167C80] disabled:opacity-40"
          >
            <Heart
              className={cn(
                "size-5",
                hydrated && saved && "fill-[#F28C5B] text-[#F28C5B]",
              )}
            />
          </button>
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
          <ReportActivityButton activity={activity} />
        </div>
      </div>

      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm text-[#4A5C5D]">
        {age && <span>{age}</span>}
        {repeat && <span>{repeat}</span>}
      </div>

      {activity.keywords.length > 0 && (
        <p className="mt-2 text-sm text-[#5A6A6B]">
          {activity.keywords.join(" · ")}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pr-12 text-sm">
        <span className="text-[#4A5C5D]">
          {locationLabel(activity, where, distanceMiles ?? activity.distanceMiles)}
        </span>
        {source && (
          <a
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-[#167C80] hover:underline"
          >
            Source
            <ExternalLink className="size-3.5" />
          </a>
        )}
      </div>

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
          className="absolute bottom-3 right-3 inline-flex size-10 items-center justify-center rounded-full bg-[#167C80] text-white shadow-sm transition hover:bg-[#126568]"
        >
          <MapPinned className="size-5" />
        </button>
      )}
    </article>
  );
}
