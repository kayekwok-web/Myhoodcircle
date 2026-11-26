"use client";

import { Share2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { shareLink } from "@/lib/share";

export function CouponShareButton({
  title,
  path,
  variant,
}: {
  title: string;
  path: string;
  variant: "card" | "detail";
}) {
  const [note, setNote] = useState<string | null>(null);

  async function onShare() {
    setNote(await shareLink({ title, path }));
    window.setTimeout(() => setNote(null), 2000);
  }

  if (variant === "card") {
    return (
      <button
        type="button"
        aria-label="Share coupon"
        onClick={() => void onShare()}
        className="relative z-10 rounded-full p-2 text-[#6B7C7D] transition hover:bg-[#F0F7F7] hover:text-[#167C80]"
      >
        <Share2 className="size-5" />
      </button>
    );
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        type="button"
        variant="outline"
        size="icon"
        aria-label="Share coupon link"
        onClick={() => void onShare()}
        className="size-10 border-[#D7E4E5]"
      >
        <Share2 />
      </Button>
      {note && (
        <p className="text-xs font-medium text-[#167C80]" role="status">
          {note}
        </p>
      )}
    </div>
  );
}
