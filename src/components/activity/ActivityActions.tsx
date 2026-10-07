"use client";

import { Heart, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSavedHydrated, useSavedStore } from "@/store/saved";
import { cn } from "@/lib/utils";

export function ActivityActions({
  activityId,
  name,
  path,
}: {
  activityId: string;
  name: string;
  path: string;
}) {
  const hydrated = useSavedHydrated();
  const saved = useSavedStore((s) => s.ids.includes(activityId));
  const toggle = useSavedStore((s) => s.toggle);

  async function onShare() {
    const url = `${window.location.origin}${path}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: name, url });
        return;
      } catch {
        /* cancelled */
      }
    }
    await navigator.clipboard.writeText(url);
  }

  return (
    <div className="flex gap-2">
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label={saved ? "Remove from saved" : "Save activity"}
        aria-pressed={saved}
        disabled={!hydrated}
        onClick={() => {
          if (!hydrated) return;
          toggle(activityId);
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
        aria-label="Share"
        onClick={() => void onShare()}
        className="border-[#D7E4E5]"
      >
        <Share2 />
      </Button>
    </div>
  );
}
