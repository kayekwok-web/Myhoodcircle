import "server-only";
import { sql } from "@/lib/db";

export type PlaceSource = "seed" | "db" | "osm" | "user";

export type PlaceHit = {
  id?: string;
  label: string;
  lat: number;
  lng: number;
  kind: string;
  source: PlaceSource;
  osmId?: string | null;
};

type SavedPlaceRow = {
  id: string;
  label: string;
  lat: number;
  lng: number;
  kind: string;
  osm_id: string | null;
  source: string;
};

function normaliseLabel(label: string): string {
  return label.trim().toLowerCase().replace(/\s+/g, " ");
}

export function isValidCoords(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

export async function searchSavedPlaces(
  query: string,
  limit = 8,
): Promise<PlaceHit[]> {
  const q = query.trim();
  if (!q) {
    const rows = await sql<SavedPlaceRow>(
      `select id, label, lat, lng, kind, osm_id, source
       from saved_places
       order by last_used_at desc
       limit $1`,
      [limit],
    );
    return rows.map(rowToHit);
  }
  const pattern = `%${normaliseLabel(q)}%`;
  const rows = await sql<SavedPlaceRow>(
    `select id, label, lat, lng, kind, osm_id, source
     from saved_places
     where label_norm like $1
     order by
       case when label_norm = $2 then 0
            when label_norm like $3 then 1
            else 2 end,
       last_used_at desc
     limit $4`,
    [pattern, normaliseLabel(q), `${normaliseLabel(q)}%`, limit],
  );
  return rows.map(rowToHit);
}

function rowToHit(row: SavedPlaceRow): PlaceHit {
  return {
    id: row.id,
    label: row.label,
    lat: Number(row.lat),
    lng: Number(row.lng),
    kind: row.kind,
    // Anything already in the table is a local hit (seed or previously saved OSM).
    source: row.source === "seed" ? "seed" : "db",
    osmId: row.osm_id,
  };
}

type NominatimItem = {
  place_id?: number;
  osm_id?: number;
  osm_type?: string;
  display_name?: string;
  lat?: string;
  lon?: string;
  type?: string;
  class?: string;
};

/** OSM Nominatim — call only when local DB has no useful matches. */
export async function searchOpenStreetMap(
  query: string,
  limit = 5,
): Promise<PlaceHit[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.searchParams.set("q", q);
  url.searchParams.set("format", "json");
  url.searchParams.set("limit", String(limit));
  url.searchParams.set("addressdetails", "0");

  const res = await fetch(url.toString(), {
    headers: {
      Accept: "application/json",
      "User-Agent": "MyHoodCircle/1.0 (place-cache; contact: mhc-local)",
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return [];

  const data = (await res.json()) as NominatimItem[];
  return data
    .map((item): PlaceHit | null => {
      const lat = Number(item.lat);
      const lng = Number(item.lon);
      const label = item.display_name?.trim();
      if (!label || !isValidCoords(lat, lng)) return null;
      const osmId =
        item.osm_type && item.osm_id != null
          ? `${item.osm_type}/${item.osm_id}`
          : item.place_id != null
            ? `place/${item.place_id}`
            : null;
      return {
        label: label.slice(0, 200),
        lat,
        lng,
        kind: item.type || item.class || "place",
        source: "osm",
        osmId,
      };
    })
    .filter((h): h is PlaceHit => h !== null);
}

/**
 * Search: DB first. If no local hits, query OSM.
 * Does not auto-save OSM hits — caller saves on pick.
 */
export async function searchPlaces(query: string): Promise<{
  results: PlaceHit[];
  queriedOsm: boolean;
}> {
  const local = await searchSavedPlaces(query, 8);
  if (local.length > 0 || query.trim().length < 2) {
    return { results: local, queriedOsm: false };
  }
  const osm = await searchOpenStreetMap(query, 5);
  return { results: osm, queriedOsm: true };
}
