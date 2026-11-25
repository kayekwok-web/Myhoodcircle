"use client";

import { Heart, Share2 } from "lucide-react";
import { useState } from "react";
import { ReportActivityButton } from "@/components/activity/ReportActivityDialog";
import { Button } from "@/components/ui/button";
import type { Activity } from "@/lib/types";
import { useSavedHydrated, useSavedStore } from "@/store/saved";
import { cn } from "@/lib/utils";

export function ActivityActions({
  activity,
  path,
}: {
  activity: Activity;
  path: string;
}) {
  const hydrated = useSavedHydrated();
  const saved = useSavedStore((s) => s.ids.includes(activity.id));
  const toggle = useSavedStore((s) => s.toggle);
  const [shareNote, setShareNote] = useState<string | null>(null);

  async function onShare() {
    const url = `${window.location.origin}${path}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: activity.name,
          text: activity.name,
          url,
        });
        setShareNote("Shared");
        return;
      } catch {
        /* cancelled — fall through to copy */
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShareNote("Link copied");
    } catch {
      window.open(url, "_blank", "noopener,noreferrer");
      setShareNote("Opened link");
    }
    window.setTimeout(() => setShareNote(null), 2000);
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={
            saved
              ? "Unlike and unsubscribe from updates"
              : "Like and get updates when this changes"
          }
          aria-pressed={saved}
          disabled={!hydrated}
          onClick={() => {
            if (!hydrated) return;
            toggle(activity.id);
          }}
          className="border-[#D7E4E5]"
        >
          <Heart
            className={cn(
              hydrated && saved && "fill-[#F28C5B] text-[#F28C5B]",
            )}
          />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Share activity link"
          onClick={() => void onShare()}
          className="border-[#D7E4E5]"
        >
          <Share2 />
        </Button>
        <ReportActivityButton activity={activity} />
      </div>
      {shareNote && (
        <p className="text-xs font-medium text-[#167C80]" role="status">
          {shareNote}
        </p>
      )}
    </div>
  );
}
