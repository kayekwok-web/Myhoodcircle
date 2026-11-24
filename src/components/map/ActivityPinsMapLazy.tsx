"use client";

import dynamic from "next/dynamic";
import type { Place } from "@/lib/types";

const ActivityPinsMap = dynamic(
  () =>
    import("@/components/map/ActivityPinsMap").then((m) => m.ActivityPinsMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-64 items-center justify-center rounded-2xl border border-[#E3EEEE] bg-[#F0F7F7] text-sm text-[#5A6A6B]">
        Loading map…
      </div>
    ),
  },
);

export function ActivityPinsMapLazy({ places }: { places: Place[] }) {
  return <ActivityPinsMap places={places} />;
}
