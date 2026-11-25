import type { Place, SearchLocation } from "@/lib/types";

const EARTH_RADIUS_MILES = 3958.8;

export function distanceMiles(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.sqrt(h));
}

export function formatDistance(miles: number): string {
  if (miles < 0.1) return "Nearby";
  if (miles < 10) return `${miles.toFixed(1)} mi`;
  return `${Math.round(miles)} mi`;
}

export function directionsUrl(place: Place): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${place.lat},${place.lng}`;
}

export function primaryPlace(places: Place[]): Place | undefined {
  return places.find((p) => p.primary) ?? places[0];
}

/**
 * Open the device maps app (Google / Apple / Waze via OS handler).
 * Prefer geo: for native apps; Google Maps directions as https fallback.
 */
export function openMapsForPlace(place: Place): void {
  if (typeof window === "undefined") return;
  const geo = geoUri(place);
  const maps = directionsUrl(place);
  try {
    window.location.href = geo;
    // If geo: is ignored (desktop), fall back shortly.
    window.setTimeout(() => {
      if (document.visibilityState === "visible") {
        window.open(maps, "_blank", "noopener,noreferrer");
      }
    }, 600);
  } catch {
    window.open(maps, "_blank", "noopener,noreferrer");
  }
}

/** Local mock geocoder — Mapbox can replace this when NEXT_PUBLIC_MAPBOX_TOKEN is set. */
export const MOCK_LOCATIONS: SearchLocation[] = [
  {
    label: "Wymondham, Norfolk",
    lat: 52.5703,
    lng: 1.1157,
    kind: "town",
  },
  {
    label: "Cromer, Norfolk",
    lat: 52.9312,
    lng: 1.3014,
    kind: "town",
  },
  {
    label: "Norwich, Norfolk",
    lat: 52.6309,
    lng: 1.2974,
    kind: "town",
  },
  {
    label: "NR18 0PH",
    lat: 52.5708,
    lng: 1.112,
    kind: "postcode",
  },
  {
    label: "NR27 9EP",
    lat: 52.9305,
    lng: 1.3019,
    kind: "postcode",
  },
  {
    label: "QE Memorial Garden, Wymondham",
    lat: 52.5718,
    lng: 1.1139,
    kind: "place",
  },
];

export function searchLocations(query: string): SearchLocation[] {
  const q = query.trim().toLowerCase();
  if (!q) return MOCK_LOCATIONS.slice(0, 4);
  return MOCK_LOCATIONS.filter((loc) => loc.label.toLowerCase().includes(q));
}

export function hasMapboxToken(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_MAPBOX_TOKEN);
}

/** Opens maps apps that understand geo: URIs (Android / some iOS flows). */
export function geoUri(place: Place): string {
  return `geo:${place.lat},${place.lng}?q=${place.lat},${place.lng}(${encodeURIComponent(place.name)})`;
}
