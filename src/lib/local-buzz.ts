import { distanceMiles, formatDistance } from "@/lib/geo";
import {
  localBuzzPosts,
  RETIRED_LOCAL_BUZZ_IDS,
} from "./local-buzz-data.ts";
import type { LocalBuzzPost, SearchLocation } from "@/lib/types";

/** Site area default when the visitor has no Where set (UK-wide listing). */
export const LOCAL_BUZZ_ORIGIN: SearchLocation = {
  label: "Wymondham, Norfolk",
  lat: 52.5703,
  lng: 1.1157,
  kind: "town",
};

export { localBuzzPosts, RETIRED_LOCAL_BUZZ_IDS };

export function getLocalBuzzPost(id: string): LocalBuzzPost | undefined {
  return localBuzzPosts.find((p) => p.id === id);
}

export type LocalBuzzPostWithDistance = LocalBuzzPost & {
  distanceMiles: number;
  distanceLabel: string;
};

export function sortLocalBuzzNearest(
  posts: LocalBuzzPost[],
  where: SearchLocation | null | undefined,
): LocalBuzzPostWithDistance[] {
  const origin = where ?? LOCAL_BUZZ_ORIGIN;
  return posts
    .map((post) => {
      const miles = distanceMiles(origin, { lat: post.lat, lng: post.lng });
      return {
        ...post,
        distanceMiles: miles,
        distanceLabel: formatDistance(miles),
      };
    })
    .sort((a, b) => a.distanceMiles - b.distanceMiles);
}
