import { Navigation } from "lucide-react";
import { directionsUrl, geoUri } from "@/lib/geo";
import { PlaceIcon, placeTypeLabel } from "@/lib/place-icons";
import type { Place } from "@/lib/types";

export function PlaceList({ places }: { places: Place[] }) {
  // The shuttle bus entry is kept in the data but hidden at launch.
  const shown = places.filter((place) => place.type !== "shuttle");
  return (
    <ul className="space-y-3">
      {shown.map((place) => (
        <li
          key={place.id}
          className="flex items-start gap-3 rounded-xl border border-[#E3EEEE] bg-white p-3"
        >
          <PlaceIcon type={place.type} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <p className="font-semibold text-[#14383A]">{place.name}</p>
              <span className="text-xs text-[#6B7C7D]">
                {placeTypeLabel(place.type)}
              </span>
            </div>
            {(place.address || place.postcode) && (
              <p className="mt-0.5 text-sm text-[#5A6A6B]">
                {[place.address, place.postcode].filter(Boolean).join(", ")}
              </p>
            )}
            {place.note && (
              <p className="mt-0.5 text-sm text-[#5A6A6B]">{place.note}</p>
            )}
            {place.time && (
              <p className="mt-0.5 text-sm font-medium text-[#167C80]">
                {place.time}
              </p>
            )}
          </div>
          <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row">
            <a
              href={geoUri(place)}
              className="inline-flex h-8 items-center justify-center gap-1 rounded-lg border border-[#167C80] px-2.5 text-[0.8rem] font-medium text-[#167C80]"
            >
              Open maps
            </a>
            <a
              href={directionsUrl(place)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-8 items-center justify-center gap-1 rounded-lg bg-[#167C80] px-2.5 text-[0.8rem] font-medium text-white hover:bg-[#126568]"
            >
              <Navigation className="size-3.5" />
              Directions
            </a>
          </div>
        </li>
      ))}
    </ul>
  );
}
