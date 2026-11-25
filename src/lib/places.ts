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

export async function upsertSavedPlace(input: {
  label: string;
  lat: number;
  lng: number;
  kind?: string;
  osmId?: string | null;
  source?: "seed" | "osm" | "user";
}): Promise<PlaceHit> {
  const label = input.label.trim().slice(0, 200);
  if (!label) throw new Error("Place name is required.");
  if (!isValidCoords(input.lat, input.lng)) {
    throw new Error("Invalid coordinates for place.");
  }
  const labelNorm = normaliseLabel(label);
  const rows = await sql<SavedPlaceRow>(
    `insert into saved_places (label, label_norm, lat, lng, kind, osm_id, source, last_used_at)
     values ($1, $2, $3, $4, $5, $6, $7, now())
     on conflict (label_norm) do update set
       lat = excluded.lat,
       lng = excluded.lng,
       kind = excluded.kind,
       osm_id = coalesce(excluded.osm_id, saved_places.osm_id),
       last_used_at = now()
     returning id, label, lat, lng, kind, osm_id, source`,
    [
      label,
      labelNorm,
      input.lat,
      input.lng,
      input.kind?.trim() || "place",
      input.osmId ?? null,
      input.source ?? "osm",
    ],
  );
  return rowToHit(rows[0]);
}

export async function getSavedPlaceById(
  id: string,
): Promise<PlaceHit | undefined> {
  const rows = await sql<SavedPlaceRow>(
    `select id, label, lat, lng, kind, osm_id, source
     from saved_places where id = $1 limit 1`,
    [id],
  );
  if (!rows[0]) return undefined;
  await sql(`update saved_places set last_used_at = now() where id = $1`, [id]);
  return rowToHit(rows[0]);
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
