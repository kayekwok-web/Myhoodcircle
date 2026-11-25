import { createHash } from "node:crypto";
import { sql } from "@/lib/db";
import { notifyActivityLikers } from "@/lib/activity-notifications";
import type { Activity, Place, UsefulLink } from "@/lib/types";

/** Public org id — stable, not the raw user UUID. */
function publicOrganisationId(ownerUserId: string): string {
  return `org-${createHash("sha256").update(ownerUserId).digest("hex").slice(0, 16)}`;
}

export type DbActivityRow = {
  id: string;
  slug: string;
  name: string;
  organisation_name: string;
  owner_user_id: string;
  keywords: string[] | null;
  suitable_for_text: string | null;
  description?: string | null;
  price_text?: string | null;
  source_url?: string | null;
  age_min: number | null;
  age_max: number | null;
  starts_at: string | null;
  ends_at: string | null;
  published: boolean;
};

export type ActivityChangeField =
  | "time"
  | "location"
  | "pins"
  | "price"
  | "description"
  | "source_links";

type PinSnapshot = {
  label: string;
  description: string;
  lat: number;
  lng: number;
};

export type DbPinRow = {
  id: string;
  activity_id: string;
  label: string;
  description: string;
  lat: number;
  lng: number;
  sort_order: number;
};

export function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `${base || "activity"}-${Date.now().toString(36)}`;
}

export async function listPublishedUserActivities(): Promise<Activity[]> {
  const rows = await sql<DbActivityRow>(
    `select * from user_activities where published = true order by created_at desc`,
  );
  const activities: Activity[] = [];
  for (const row of rows) {
    activities.push(await hydrateActivity(row));
  }
  return activities;
}

export async function getUserActivityBySlugOrId(
  idOrSlug: string,
): Promise<Activity | undefined> {
  const rows = await sql<DbActivityRow>(
    `select * from user_activities where id::text = $1 or slug = $1 limit 1`,
    [idOrSlug],
  );
  if (!rows[0]) return undefined;
  return hydrateActivity(rows[0]);
}

function sourceLinksFromUrl(url: string | null | undefined): UsefulLink[] {
  const trimmed = url?.trim() ?? "";
  if (!trimmed) return [];
  return [
    {
      id: "source",
      type: "event_website",
      label: "Source",
      url: trimmed,
    },
  ];
}

function pinSnapshot(pins: PinSnapshot[]): string {
  return JSON.stringify(
    pins.map((p) => ({
      label: p.label.trim().toLowerCase(),
      description: p.description.trim().toLowerCase(),
      lat: Number(p.lat.toFixed(5)),
      lng: Number(p.lng.toFixed(5)),
    })),
  );
}

function isoOrEmpty(value: string | null | undefined): string {
  if (!value) return "";
  const t = Date.parse(value);
  return Number.isFinite(t) ? new Date(t).toISOString() : value;
}

function detectActivityChanges(input: {
  before: {
    startsAt: string | null;
    endsAt: string | null;
    description: string;
    priceText: string;
    sourceUrl: string;
    pins: PinSnapshot[];
  };
  after: {
    startsAt: string | null;
    endsAt: string | null;
    description: string;
    priceText: string;
    sourceUrl: string;
    pins: PinSnapshot[];
  };
}): ActivityChangeField[] {
  const changed: ActivityChangeField[] = [];
  if (
    isoOrEmpty(input.before.startsAt) !== isoOrEmpty(input.after.startsAt) ||
    isoOrEmpty(input.before.endsAt) !== isoOrEmpty(input.after.endsAt)
  ) {
    changed.push("time");
  }
  const beforePins = pinSnapshot(input.before.pins);
  const afterPins = pinSnapshot(input.after.pins);
  if (beforePins !== afterPins) {
    changed.push("pins");
    const beforePrimary = input.before.pins[0];
    const afterPrimary = input.after.pins[0];
    const locationMoved =
      !beforePrimary ||
      !afterPrimary ||
      Number(beforePrimary.lat.toFixed(5)) !==
        Number(afterPrimary.lat.toFixed(5)) ||
      Number(beforePrimary.lng.toFixed(5)) !==
        Number(afterPrimary.lng.toFixed(5)) ||
      beforePrimary.label.trim().toLowerCase() !==
        afterPrimary.label.trim().toLowerCase();
    if (locationMoved) changed.push("location");
  }
  if (
    input.before.priceText.trim() !== input.after.priceText.trim()
  ) {
    changed.push("price");
  }
  if (
    input.before.description.trim() !== input.after.description.trim()
  ) {
    changed.push("description");
  }
  if (
    input.before.sourceUrl.trim() !== input.after.sourceUrl.trim()
  ) {
    changed.push("source_links");
  }
  return changed;
}

function summariseChanges(fields: ActivityChangeField[]): string {
  const labels: Record<ActivityChangeField, string> = {
    time: "time",
    location: "location",
    pins: "map pins",
    price: "price",
    description: "description",
    source_links: "source links",
  };
  const parts = fields.map((f) => labels[f]);
  if (parts.length === 1) return `Updated ${parts[0]}.`;
  if (parts.length === 2) return `Updated ${parts[0]} and ${parts[1]}.`;
  return `Updated ${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}.`;
}

async function hydrateActivity(row: DbActivityRow): Promise<Activity> {
  const pins = await sql<DbPinRow>(
    `select * from activity_pins where activity_id = $1 order by sort_order asc, created_at asc`,
    [row.id],
  );
  const places: Place[] = pins.map((pin, index) => ({
    id: pin.id,
    name: pin.label,
    type: "other",
    lat: Number(pin.lat),
    lng: Number(pin.lng),
    note: pin.description || undefined,
    primary: index === 0,
  }));

  const startsAt =
    row.starts_at ?? new Date().toISOString();
  const endsAt =
    row.ends_at ??
    new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();

  const description = row.description?.trim() || undefined;
  const priceText = row.price_text?.trim() || undefined;

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    organisationId: publicOrganisationId(row.owner_user_id),
    organisationName: row.organisation_name,
    categoryIds: ["cat-community"],
    keywords: row.keywords ?? [],
    tags: [],
    suitableForText: row.suitable_for_text ?? undefined,
    description,
    priceText,
    ageMin: row.age_min ?? undefined,
    ageMax: row.age_max ?? undefined,
    ageRules: priceText
      ? [{ kind: "price", amount: 0, currency: "GBP", note: priceText }]
      : [],
    places,
    links: sourceLinksFromUrl(row.source_url),
    occurrences: [
      {
        id: `occ-${row.id}`,
        startsAt,
        endsAt,
      },
    ],
    published: row.published,
    status: "published",
  };
}

export async function createUserActivity(input: {
  ownerUserId: string;
  name: string;
  organisationName: string;
  keywords?: string[];
  suitableForText?: string;
  description?: string;
  priceText?: string;
  sourceUrl?: string;
  ageMin?: number | null;
  ageMax?: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  pins: Array<{ label: string; description?: string; lat: number; lng: number }>;
}): Promise<Activity> {
  if (!input.pins.length) {
    throw new Error("Add at least one map pin.");
  }
  const slug = slugify(input.name);
  const rows = await sql<DbActivityRow>(
    `insert into user_activities
      (slug, name, organisation_name, owner_user_id, keywords, suitable_for_text,
       description, price_text, source_url, age_min, age_max, starts_at, ends_at, published)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,true)
     returning *`,
    [
      slug,
      input.name.trim(),
      input.organisationName.trim(),
      input.ownerUserId,
      input.keywords ?? [],
      input.suitableForText?.trim() || null,
      input.description?.trim() || "",
      input.priceText?.trim() || "",
      input.sourceUrl?.trim() || "",
      input.ageMin ?? null,
      input.ageMax ?? null,
      input.startsAt || null,
      input.endsAt || null,
    ],
  );
  const activity = rows[0];
  let order = 0;
  for (const pin of input.pins) {
    await sql(
      `insert into activity_pins (activity_id, label, description, lat, lng, sort_order)
       values ($1,$2,$3,$4,$5,$6)`,
      [
        activity.id,
        pin.label.trim() || "Pin",
        pin.description?.trim() || "",
        pin.lat,
        pin.lng,
        order++,
      ],
    );
  }
  return hydrateActivity(activity);
}

export async function listOwnedUserActivities(
  ownerUserId: string,
): Promise<Activity[]> {
  const rows = await sql<DbActivityRow>(
    `select * from user_activities
     where owner_user_id = $1
     order by created_at desc`,
    [ownerUserId],
  );
  const activities: Activity[] = [];
  for (const row of rows) {
    activities.push(await hydrateActivity(row));
  }
  return activities;
}

export async function getOwnedActivityRow(
  activityId: string,
  ownerUserId: string,
): Promise<DbActivityRow | null> {
  const rows = await sql<DbActivityRow>(
    `select * from user_activities
     where id::text = $1 and owner_user_id = $2
     limit 1`,
    [activityId, ownerUserId],
  );
  return rows[0] ?? null;
}

export async function updateUserActivity(input: {
  activityId: string;
  ownerUserId: string;
  name: string;
  organisationName?: string;
  keywords?: string[];
  suitableForText?: string;
  description?: string;
  priceText?: string;
  sourceUrl?: string;
  ageMin?: number | null;
  ageMax?: number | null;
  startsAt?: string | null;
  endsAt?: string | null;
  pins: Array<{ label: string; description?: string; lat: number; lng: number }>;
}): Promise<{ activity: Activity; notified: number; changes: ActivityChangeField[] }> {
  if (!input.pins.length) {
    throw new Error("Add at least one map pin.");
  }

  const before = await getOwnedActivityRow(input.activityId, input.ownerUserId);
  if (!before) {
    throw new Error("Activity not found.");
  }

  const beforePins = await sql<DbPinRow>(
    `select * from activity_pins where activity_id = $1 order by sort_order asc, created_at asc`,
    [before.id],
  );

  const afterPins: PinSnapshot[] = input.pins.map((p) => ({
    label: p.label.trim() || "Pin",
    description: p.description?.trim() || "",
    lat: p.lat,
    lng: p.lng,
  }));

  const changes = detectActivityChanges({
    before: {
      startsAt: before.starts_at,
      endsAt: before.ends_at,
      description: before.description ?? "",
      priceText: before.price_text ?? "",
      sourceUrl: before.source_url ?? "",
      pins: beforePins.map((p) => ({
        label: p.label,
        description: p.description,
        lat: Number(p.lat),
        lng: Number(p.lng),
      })),
    },
    after: {
      startsAt: input.startsAt || null,
      endsAt: input.endsAt || null,
      description: input.description?.trim() || "",
      priceText: input.priceText?.trim() || "",
      sourceUrl: input.sourceUrl?.trim() || "",
      pins: afterPins,
    },
  });

  const rows = await sql<DbActivityRow>(
    `update user_activities set
       name = $3,
       organisation_name = coalesce($4, organisation_name),
       keywords = $5,
       suitable_for_text = $6,
       description = $7,
       price_text = $8,
       source_url = $9,
       age_min = $10,
       age_max = $11,
       starts_at = $12,
       ends_at = $13
     where id = $1 and owner_user_id = $2
     returning *`,
    [
      before.id,
      input.ownerUserId,
      input.name.trim(),
      input.organisationName?.trim() || null,
      input.keywords ?? [],
      input.suitableForText?.trim() || null,
      input.description?.trim() || "",
      input.priceText?.trim() || "",
      input.sourceUrl?.trim() || "",
      input.ageMin ?? null,
      input.ageMax ?? null,
      input.startsAt || null,
      input.endsAt || null,
    ],
  );
  const updated = rows[0];
  if (!updated) throw new Error("Could not update activity.");

  await sql(`delete from activity_pins where activity_id = $1`, [updated.id]);
  let order = 0;
  for (const pin of afterPins) {
    await sql(
      `insert into activity_pins (activity_id, label, description, lat, lng, sort_order)
       values ($1,$2,$3,$4,$5,$6)`,
      [updated.id, pin.label, pin.description, pin.lat, pin.lng, order++],
    );
  }

  let notified = 0;
  if (changes.length > 0) {
    notified = await notifyActivityLikers({
      activityId: updated.id,
      activitySlug: updated.slug,
      activityName: updated.name,
      summary: summariseChanges(changes),
      excludeUserId: input.ownerUserId,
    });
  }

  return {
    activity: await hydrateActivity(updated),
    notified,
    changes,
  };
}
