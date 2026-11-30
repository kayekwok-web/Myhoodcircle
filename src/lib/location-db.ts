import type { Db } from "./db-port.ts";

/**
 * The shared location database (table saved_places). Searches always look here
 * first; an outside geocoder is only asked when nothing local matches, or when
 * the person explicitly asks for more. New places are saved once and reused.
 */

export type LocationScope = "public" | "personal";

export type LocationHit = {
  id?: string;
  /** Place or venue name. */
  label: string;
  address: string;
  postcode: string;
  lat: number;
  lng: number;
  kind: string;
  /** "mhc" for anything already stored, "seed" for built-in places, "osm" for outside results. */
  source: "mhc" | "seed" | "osm";
  scope: LocationScope;
  osmId?: string | null;
};

type Row = {
  id: string;
  label: string;
  address: string;
  postcode: string;
  lat: number;
  lng: number;
  kind: string;
  osm_id: string | null;
  source: string;
  scope: LocationScope;
};

const COLUMNS = "id, label, address, postcode, lat, lng, kind, osm_id, source, scope";
const MIN_SEARCH_LENGTH = 2;
/** Two places with the same name this close together are the same place. */
const SAME_PLACE_DEGREES = 0.0005;

export function normaliseText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

/** Text a place is found by: name, address and the postcode with and without its space. */
export function searchTextFor(input: { label: string; address?: string; postcode?: string }): string {
  const postcode = normaliseText(input.postcode ?? "");
  return normaliseText(
    [input.label, input.address ?? "", postcode, postcode.replace(/\s+/g, "")].filter(Boolean).join(" "),
  );
}

export function isValidCoords(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    !(lat === 0 && lng === 0)
  );
}

function toHit(row: Row): LocationHit {
  return {
    id: row.id,
    label: row.label,
    address: row.address,
    postcode: row.postcode,
    lat: Number(row.lat),
    lng: Number(row.lng),
    kind: row.kind,
    source: row.source === "seed" ? "seed" : row.source === "osm" ? "osm" : "mhc",
    scope: row.scope,
    osmId: row.osm_id,
  };
}

function likeEscape(token: string): string {
  return token.replace(/[\\%_]/g, (c) => `\\${c}`);
}

/** Places from our own database that the person may see: public ones and their own. */
export async function searchStoredLocations(
  db: Db,
  query: string,
  userId: string | null,
  limit = 8,
): Promise<LocationHit[]> {
  const q = normaliseText(query);
  if (q.length < MIN_SEARCH_LENGTH) return [];
  const tokens = q.split(/[\s,]+/).filter(Boolean).slice(0, 6);
  const params: unknown[] = [userId];
  const clauses = tokens.map((token) => {
    params.push(`%${likeEscape(token)}%`);
    return `search_text like $${params.length}`;
  });
  params.push(q, `${likeEscape(q)}%`, limit);
  const exact = params.length - 2;
  const prefix = params.length - 1;
  const lim = params.length;
  const rows = await db.query<Row>(
    `select ${COLUMNS} from saved_places
     where (scope = 'public' or owner_user_id = $1) and ${clauses.join(" and ")}
     order by case when label_norm = $${exact} then 0
                   when label_norm like $${prefix} then 1
                   else 2 end,
              case when owner_user_id is not null then 0 else 1 end,
              last_used_at desc
     limit $${lim}`,
    params,
  );
  return rows.map(toHit);
}

export type NewLocation = {
  label: string;
  address?: string;
  postcode?: string;
  lat: number;
  lng: number;
  kind?: string;
  source: "osm" | "user";
  osmId?: string | null;
  scope: LocationScope;
  ownerUserId?: string | null;
};

export type SaveResult = { ok: true; location: LocationHit; created: boolean } | { ok: false; error: string };

/**
 * Stores a place once. A repeat (same outside id, or same name at the same spot
 * for the same owner) returns the stored record instead of adding another.
 */
export async function saveLocation(db: Db, input: NewLocation): Promise<SaveResult> {
  const label = input.label.trim().slice(0, 200);
  if (!label) return { ok: false, error: "A place needs a name." };
  if (!isValidCoords(input.lat, input.lng)) return { ok: false, error: "Please select a valid location on the map." };
  const scope: LocationScope = input.scope === "personal" ? "personal" : "public";
  const owner = scope === "personal" ? input.ownerUserId ?? null : null;
  if (scope === "personal" && !owner) return { ok: false, error: "Sign in to save a place." };
  const labelNorm = normaliseText(label);
  const address = (input.address ?? "").trim().slice(0, 300);
  const postcode = (input.postcode ?? "").trim().slice(0, 12);

  if (input.osmId && scope === "public") {
    const byOutsideId = await db.query<Row>(
      `select ${COLUMNS} from saved_places where osm_id = $1 and scope = 'public' limit 1`,
      [input.osmId],
    );
    if (byOutsideId[0]) {
      await touch(db, byOutsideId[0].id);
      return { ok: true, location: toHit(byOutsideId[0]), created: false };
    }
  }
  const nearby = await db.query<Row>(
    `select ${COLUMNS} from saved_places
     where label_norm = $1 and scope = $2 and owner_user_id is not distinct from $3
       and abs(lat - $4) < $6 and abs(lng - $5) < $6
     limit 1`,
    [labelNorm, scope, owner, input.lat, input.lng, SAME_PLACE_DEGREES],
  );
  if (nearby[0]) {
    await touch(db, nearby[0].id);
    return { ok: true, location: toHit(nearby[0]), created: false };
  }
  const inserted = await db.query<Row>(
    `insert into saved_places
       (label, label_norm, address, postcode, lat, lng, kind, osm_id, source, scope, owner_user_id, search_text)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
     returning ${COLUMNS}`,
    [
      label,
      labelNorm,
      address,
      postcode,
      input.lat,
      input.lng,
      (input.kind ?? "place").slice(0, 40),
      scope === "public" ? input.osmId ?? null : null,
      input.source,
      scope,
      owner,
      searchTextFor({ label, address, postcode }),
    ],
  );
  return { ok: true, location: toHit(inserted[0]), created: true };
}

const PLACE_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The signed-in person's own saved pins, not the shared public places. */
export async function listPersonalLocations(db: Db, userId: string): Promise<LocationHit[]> {
  const rows = await db.query<Row>(
    `select ${COLUMNS} from saved_places
     where scope = 'personal' and owner_user_id = $1
     order by label_norm asc`,
    [userId],
  );
  return rows.map(toHit);
}

export type PersonalLocationEdits = { label: string; address?: string; postcode?: string };

/** Renames or rewrites the address of one of the person's own saved pins. */
export async function updatePersonalLocation(
  db: Db,
  userId: string,
  id: string,
  edits: PersonalLocationEdits,
): Promise<SaveResult> {
  if (!PLACE_ID.test(id)) return { ok: false, error: "That saved pin was not found." };
  const label = edits.label.trim().slice(0, 200);
  if (!label) return { ok: false, error: "A place needs a name." };
  const address = (edits.address ?? "").trim().slice(0, 300);
  const postcode = (edits.postcode ?? "").trim().slice(0, 12);
  const rows = await db.query<Row>(
    `update saved_places
     set label = $1, label_norm = $2, address = $3, postcode = $4, search_text = $5, updated_at = now()
     where id = $6 and scope = 'personal' and owner_user_id = $7
     returning ${COLUMNS}`,
    [label, normaliseText(label), address, postcode, searchTextFor({ label, address, postcode }), id, userId],
  );
  if (!rows[0]) return { ok: false, error: "That saved pin was not found." };
  return { ok: true, location: toHit(rows[0]), created: false };
}

/** Removes one of the person's own saved pins. Pins already used on an activity stay where they are. */
export async function deletePersonalLocation(
  db: Db,
  userId: string,
  id: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!PLACE_ID.test(id)) return { ok: false, error: "That saved pin was not found." };
  const rows = await db.query<{ id: string }>(
    `delete from saved_places
     where id = $1 and scope = 'personal' and owner_user_id = $2
     returning id`,
    [id, userId],
  );
  if (!rows[0]) return { ok: false, error: "That saved pin was not found." };
  return { ok: true };
}

async function touch(db: Db, id: string): Promise<void> {
  await db.query(`update saved_places set last_used_at = now() where id = $1`, [id]);
}

export type OutsideSearch = (query: string) => Promise<LocationHit[]>;

/**
 * Database first. The outside geocoder runs only when nothing stored matches,
 * or when `moreOnline` is set because the person found no suitable stored result.
 */
export async function searchLocations(
  db: Db,
  input: { query: string; userId: string | null; outside: OutsideSearch; moreOnline?: boolean },
): Promise<{ results: LocationHit[]; queriedOutside: boolean }> {
  const stored = await searchStoredLocations(db, input.query, input.userId);
  const needsOutside = stored.length === 0 || Boolean(input.moreOnline);
  if (!needsOutside || normaliseText(input.query).length < 3) {
    return { results: stored, queriedOutside: false };
  }
  const outside = await input.outside(input.query).catch(() => []);
  const seen = new Set(stored.map((s) => s.osmId).filter(Boolean));
  return {
    results: [...stored, ...outside.filter((o) => !o.osmId || !seen.has(o.osmId))],
    queriedOutside: true,
  };
}

export type PinForLinking = {
  label: string;
  address?: string;
  lat: number;
  lng: number;
  scope: "public" | "saved" | "activity";
  locationId?: string;
};

/**
 * Before an activity's points are stored: points marked public or saved are linked to a
 * shared place, creating it if needed. The point keeps its own coordinates either way, so
 * nudging a pin on one activity never moves the shared place.
 */
export async function resolvePinLocations<T extends PinForLinking>(
  db: Db,
  userId: string,
  pins: readonly T[],
): Promise<Array<T & { locationId: string | null }>> {
  const out: Array<T & { locationId: string | null }> = [];
  for (const pin of pins) {
    if (pin.scope === "activity") {
      out.push({ ...pin, locationId: null });
      continue;
    }
    const wanted: LocationScope = pin.scope === "public" ? "public" : "personal";
    if (pin.locationId) {
      const existing = await db.query<{ id: string }>(
        `select id from saved_places
         where id::text = $1 and scope = $2 and ($2 = 'public' or owner_user_id = $3)`,
        [pin.locationId, wanted, userId],
      );
      if (existing[0]) {
        out.push({ ...pin, locationId: existing[0].id });
        continue;
      }
    }
    const saved = await saveLocation(db, {
      label: pin.label,
      address: pin.address,
      lat: pin.lat,
      lng: pin.lng,
      source: "user",
      scope: wanted,
      ownerUserId: userId,
    });
    out.push({ ...pin, locationId: saved.ok ? (saved.location.id ?? null) : null });
  }
  return out;
}
