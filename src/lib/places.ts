import "server-only";
import { appDb } from "@/lib/app-db";
import {
  deletePersonalLocation,
  isValidCoords,
  listPersonalLocations,
  saveLocation,
  searchLocations,
  updatePersonalLocation,
  type LocationHit,
  type NewLocation,
  type PersonalLocationEdits,
  type SaveResult,
} from "@/lib/location-db";

export { isValidCoords };

export type PlaceSource = "seed" | "db" | "osm" | "user";

export type PlaceHit = {
  id?: string;
  label: string;
  address: string;
  postcode: string;
  lat: number;
  lng: number;
  kind: string;
  source: PlaceSource;
  scope: "public" | "personal";
  osmId?: string | null;
};

function toPlaceHit(hit: LocationHit): PlaceHit {
  return {
    id: hit.id,
    label: hit.label,
    address: hit.address,
    postcode: hit.postcode,
    lat: hit.lat,
    lng: hit.lng,
    kind: hit.kind,
    source: hit.source === "mhc" ? "db" : hit.source,
    scope: hit.scope,
    osmId: hit.osmId,
  };
}

type NominatimItem = {
  place_id?: number;
  osm_id?: number;
  osm_type?: string;
  name?: string;
  display_name?: string;
  lat?: string;
  lon?: string;
  type?: string;
  class?: string;
  address?: { postcode?: string };
};

/**
 * OpenStreetMap Nominatim, the only outside geocoder. Call it sparingly: the
 * database is searched first and results are stored so the same place is not
 * looked up twice. Its data is ODbL, so it may be stored with attribution.
 */
export async function searchOpenStreetMap(query: string, limit = 5): Promise<LocationHit[]> {
  const q = query.trim();
  if (q.length < 3) return [];

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", q);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("addressdetails", "1");
  const countries = (process.env.MHC_GEOCODER_COUNTRIES ?? "gb").trim();
  if (countries) url.searchParams.set("countrycodes", countries);

  const res = await fetch(url.toString(), {
    headers: {
      Accept: "application/json",
      "User-Agent": `MyHoodCircle/1.0 (${process.env.MHC_GEOCODER_CONTACT ?? "support@myhoodcircle.com"})`,
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return [];

  const data = (await res.json()) as NominatimItem[];
  return data
    .map((item): LocationHit | null => {
      const lat = Number(item.lat);
      const lng = Number(item.lon);
      const display = item.display_name?.trim();
      if (!display || !isValidCoords(lat, lng)) return null;
      const name = item.name?.trim() || display.split(",")[0]?.trim() || display;
      const osmId =
        item.osm_type && item.osm_id != null
          ? `${item.osm_type}/${item.osm_id}`
          : item.place_id != null
            ? `place/${item.place_id}`
            : null;
      return {
        label: name.slice(0, 200),
        address: display.slice(0, 300),
        postcode: item.address?.postcode?.slice(0, 12) ?? "",
        lat,
        lng,
        kind: item.type || item.class || "place",
        source: "osm",
        scope: "public",
        osmId,
      };
    })
    .filter((h): h is LocationHit => h !== null);
}

/** Database first; the outside search runs only when nothing stored matches or `moreOnline` is set. */
export async function searchPlaces(
  query: string,
  options: { userId?: string | null; moreOnline?: boolean } = {},
): Promise<{ results: PlaceHit[]; queriedOsm: boolean }> {
  const { results, queriedOutside } = await searchLocations(appDb, {
    query,
    userId: options.userId ?? null,
    moreOnline: options.moreOnline,
    outside: (q) => searchOpenStreetMap(q, 5),
  });
  return { results: results.map(toPlaceHit), queriedOsm: queriedOutside };
}

export async function listOwnPlaces(userId: string): Promise<PlaceHit[]> {
  return (await listPersonalLocations(appDb, userId)).map(toPlaceHit);
}

export async function updateOwnPlace(userId: string, id: string, edits: PersonalLocationEdits) {
  const saved = await updatePersonalLocation(appDb, userId, id, edits);
  return saved.ok ? { ...saved, place: toPlaceHit(saved.location) } : saved;
}

export async function deleteOwnPlace(userId: string, id: string) {
  return deletePersonalLocation(appDb, userId, id);
}

export async function savePlace(
  input: NewLocation,
): Promise<SaveResult & { place?: PlaceHit }> {
  const saved = await saveLocation(appDb, input);
  return saved.ok ? { ...saved, place: toPlaceHit(saved.location) } : saved;
}
