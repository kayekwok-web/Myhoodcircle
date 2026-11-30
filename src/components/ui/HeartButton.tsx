"use client";

import { Heart } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useFavourites } from "@/store/favourites";
import { cn } from "@/lib/utils";

export function HeartButton({
  favouriteKey,
  label,
  variant = "detail",
}: {
  favouriteKey: string;
  label: string;
  variant?: "card" | "detail";
}) {
  const active = useFavourites((s) => s.keys.includes(favouriteKey));
  const toggle = useFavourites((s) => s.toggle);

  useEffect(() => {
    void Promise.resolve(useFavourites.persist.rehydrate()).then(() =>
      useFavourites.getState().syncWithAccount(),
    );
  }, []);

  if (variant === "card") {
    return (
      <button
        type="button"
        data-testid="heart"
        aria-pressed={active}
        aria-label={active ? `Remove ${label} from favourites` : `Add ${label} to favourites`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          toggle(favouriteKey);
        }}
        className={cn(
          "relative z-10 inline-flex min-h-11 min-w-12 flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1 text-[#6B7C7D] transition hover:bg-[#F0F7F7] hover:text-[#167C80]",
          active && "text-[#F28C5B] hover:text-[#F28C5B]",
        )}
      >
        <Heart className={cn("size-5", active && "fill-current")} />
        <span className="text-xs leading-none">{active ? "Saved" : "Save"}</span>
      </button>
    );
  }

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      data-testid="heart"
      aria-pressed={active}
      aria-label={active ? `Remove ${label} from favourites` : `Add ${label} to favourites`}
      onClick={() => toggle(favouriteKey)}
      className={cn(
        "size-10 border-[#D7E4E5]",
        active && "border-[#F28C5B] text-[#F28C5B]",
      )}
    >
      <Heart className={cn(active && "fill-current")} />
    </Button>
  );
}
