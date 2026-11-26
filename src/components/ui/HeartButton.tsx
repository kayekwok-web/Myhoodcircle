"use client";

import { Heart } from "lucide-react";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { useFavourites } from "@/store/favourites";
import { cn } from "@/lib/utils";

export function HeartButton({
  favouriteKey,
  label,
}: {
  favouriteKey: string;
  label: string;
}) {
  const active = useFavourites((s) => s.keys.includes(favouriteKey));
  const toggle = useFavourites((s) => s.toggle);

  useEffect(() => {
    void useFavourites.persist.rehydrate();
  }, []);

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
