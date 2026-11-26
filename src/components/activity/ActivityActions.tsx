"use client";

import { Share2 } from "lucide-react";
import { useState } from "react";
import { HideButton } from "@/components/hide/HideButton";
import { ReportButton } from "@/components/hide/ReportButton";
import { Button } from "@/components/ui/button";
import { HeartButton } from "@/components/ui/HeartButton";
import type { Activity } from "@/lib/types";

export function ActivityActions({
  activity,
  path,
}: {
  activity: Activity;
  path: string;
}) {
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
        <HeartButton
          favouriteKey={`activity:${activity.id}`}
          label={activity.name}
        />
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label="Share activity link"
          onClick={() => void onShare()}
          className="size-10 border-[#D7E4E5]"
        >
          <Share2 />
        </Button>
        <HideButton
          kind="activity"
          itemId={activity.id}
          organiserId={activity.organisationId}
          organiserName={activity.organisationName}
        />
        <ReportButton kind="activity" itemId={activity.id} />
      </div>
      {shareNote && (
        <p className="text-xs font-medium text-[#167C80]" role="status">
          {shareNote}
        </p>
      )}
    </div>
  );
}
