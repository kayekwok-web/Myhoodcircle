"use client";

import { Share2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { SHARE_NOTES, shareLink } from "@/lib/share";
import { cn } from "@/lib/utils";

/**
 * Shares one item's own page. Used on cards (round, quiet) and detail pages
 * (outlined). Clicks never reach the card link or anything else on the card.
 */
export function ShareButton({
  title,
  path,
  label,
  variant,
}: {
  title: string;
  path: string;
  label: string;
  variant: "card" | "detail";
}) {
  const [note, setNote] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function onShare(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    const { status } = await shareLink({ title, path });
    setNote(SHARE_NOTES[status]);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNote(null), 2500);
  }

  const bubble = note && (
    <span
      role="status"
      data-testid="share-note"
      className={cn(
        "pointer-events-none absolute top-full right-0 z-30 mt-1 whitespace-nowrap rounded-md bg-[#14383A] px-2.5 py-1 text-xs font-medium text-white shadow-md",
      )}
    >
      {note}
    </span>
  );

  return (
    <span className="relative inline-flex">
      {variant === "card" ? (
        <button
          type="button"
          data-testid="share"
          aria-label={label}
          onClick={(e) => void onShare(e)}
          className="relative z-10 inline-flex min-h-11 min-w-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1 text-[#6B7C7D] transition hover:bg-[#F0F7F7] hover:text-[#167C80]"
        >
          <Share2 className="size-5" />
          <span className="text-xs leading-none">Share</span>
        </button>
      ) : (
        <Button
          type="button"
          variant="outline"
          size="icon"
          data-testid="share"
          aria-label={label}
          onClick={(e) => void onShare(e)}
          className="size-10 border-[#D7E4E5]"
        >
          <Share2 />
        </Button>
      )}
      {bubble}
    </span>
  );
}
