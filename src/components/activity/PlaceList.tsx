import { Navigation } from "lucide-react";
import { directionsUrl } from "@/lib/geo";
import { PlaceIcon, placeTypeLabel } from "@/lib/place-icons";
import type { Place } from "@/lib/types";
export function PlaceList({ places }: { places: Place[] }) {
  return (
    <ul className="space-y-3">
      {places.map((place) => (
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
          <a
            href={directionsUrl(place)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-lg bg-[#167C80] px-2.5 text-[0.8rem] font-medium text-white hover:bg-[#126568]"
          >
            <Navigation className="size-3.5" />
            Directions
          </a>
        </li>
      ))}
    </ul>
  );
}
