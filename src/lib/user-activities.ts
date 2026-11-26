import { DEFAULT_SEND_ACCESS, isSendAccess, type SendAccess } from "@/lib/send-access";
import { createHash } from "node:crypto";
import { sql } from "@/lib/db";
import { safeHttpUrl } from "@/lib/links";
import type { ActivityFormData } from "@/lib/activity-form";
import { expandOccurrences, patternToRepeat } from "@/lib/recurrence";
import type { Activity, Place, RecurrencePattern, UsefulLink } from "@/lib/types";

/** Public org id — stable, not the raw user UUID. */
export function publicOrganisationId(ownerUserId: string): string {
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
  recurrence?: RecurrencePattern | null;
  recurrence_ends_on?: string | null;
  published: boolean;
  send_access?: string | null;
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
  options: { includeUnpublished?: boolean } = {},
): Promise<Activity | undefined> {
  const rows = await sql<DbActivityRow>(
    `select * from user_activities
     where (id::text = $1 or slug = $1) and ($2::boolean or published = true)
     limit 1`,
    [idOrSlug, Boolean(options.includeUnpublished)],
  );
  if (!rows[0]) return undefined;
  return hydrateActivity(rows[0]);
}

function sourceLinksFromUrl(url: string | null | undefined): UsefulLink[] {
  const safe = safeHttpUrl(url);
  if (!safe) return [];
  return [
    {
      id: "source",
      type: "event_website",
      label: "Source",
      url: safe,
    },
  ];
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

  const repeats = Boolean(row.recurrence && row.starts_at && row.ends_at);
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
    sendAccess: isSendAccess(row.send_access) ? row.send_access : DEFAULT_SEND_ACCESS,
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
    recurrence: repeats ? row.recurrence ?? undefined : undefined,
    recurrenceEndsOn: repeats ? row.recurrence_ends_on ?? undefined : undefined,
    occurrences: repeats
      ? expandOccurrences({
          idPrefix: `occ-${row.id}`,
          startsAt,
          endsAt,
          pattern: row.recurrence as RecurrencePattern,
          endsOn: row.recurrence_ends_on,
        })
      : [
          {
            id: `occ-${row.id}`,
            startsAt,
            endsAt,
          },
        ],
    published: row.published,
    status: row.published ? "published" : "draft",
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
  recurrence?: RecurrencePattern | null;
  recurrenceEndsOn?: string | null;
  sendAccess?: SendAccess;
  published?: boolean;
  pins: Array<{ label: string; description?: string; lat: number; lng: number }>;
}): Promise<Activity> {
  const published = input.published ?? true;
  if (published && !input.pins.length) {
    throw new Error("Add at least one map pin.");
  }
  const slug = slugify(input.name);
  const rows = await sql<DbActivityRow>(
    `insert into user_activities
      (slug, name, organisation_name, owner_user_id, keywords, suitable_for_text,
       description, price_text, source_url, age_min, age_max, starts_at, ends_at,
       recurrence, recurrence_ends_on, published, send_access)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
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
      safeHttpUrl(input.sourceUrl) ?? "",
      input.ageMin ?? null,
      input.ageMax ?? null,
      input.startsAt || null,
      input.endsAt || null,
      input.recurrence ? JSON.stringify(input.recurrence) : null,
      input.recurrence ? input.recurrenceEndsOn || null : null,
      published,
      isSendAccess(input.sendAccess) ? input.sendAccess : DEFAULT_SEND_ACCESS,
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

async function insertPins(
  activityId: string,
  pins: Array<{ label: string; description?: string; lat: number; lng: number }>,
) {
  let order = 0;
  for (const pin of pins) {
    await sql(
      `insert into activity_pins (activity_id, label, description, lat, lng, sort_order)
       values ($1,$2,$3,$4,$5,$6)`,
      [
        activityId,
        pin.label.trim() || "Pin",
        pin.description?.trim() || "",
        pin.lat,
        pin.lng,
        order++,
      ],
    );
  }
}

export type OwnActivityRecord = {
  row: DbActivityRow;
  pins: DbPinRow[];
};

/** Owner-scoped read (drafts included). Undefined unless the user owns it. */
export async function getOwnActivityRecord(
  idOrSlug: string,
  ownerUserId: string,
): Promise<OwnActivityRecord | undefined> {
  const rows = await sql<DbActivityRow>(
    `select * from user_activities
     where (id::text = $1 or slug = $1) and owner_user_id = $2 limit 1`,
    [idOrSlug, ownerUserId],
  );
  if (!rows[0]) return undefined;
  const pins = await sql<DbPinRow>(
    `select * from activity_pins where activity_id = $1 order by sort_order asc, created_at asc`,
    [rows[0].id],
  );
  return { row: rows[0], pins };
}

export async function listOwnActivities(
  ownerUserId: string,
): Promise<Activity[]> {
  const rows = await sql<DbActivityRow>(
    `select * from user_activities where owner_user_id = $1 order by created_at desc`,
    [ownerUserId],
  );
  const out: Activity[] = [];
  for (const row of rows) {
    const activity = await hydrateActivity(row);
    // A draft with no start time has no real date; don't show the placeholder one.
    out.push(row.starts_at ? activity : { ...activity, occurrences: [] });
  }
  return out;
}

export async function countOwnActivities(ownerUserId: string): Promise<number> {
  const rows = await sql<{ n: string }>(
    `select count(*)::text as n from user_activities where owner_user_id = $1`,
    [ownerUserId],
  );
  return Number(rows[0]?.n ?? 0);
}

/** Updates the owner's activity and replaces its pins. Undefined if not theirs. */
export async function updateUserActivity(
  id: string,
  ownerUserId: string,
  input: {
    name: string;
    organisationName: string;
    keywords: string[];
    suitableForText: string;
    description: string;
    priceText: string;
    sourceUrl: string;
    ageMin: number | null;
    ageMax: number | null;
    startsAt: string | null;
    endsAt: string | null;
    recurrence: RecurrencePattern | null;
    recurrenceEndsOn: string | null;
    sendAccess: SendAccess;
    published: boolean;
    pins: Array<{ label: string; description?: string; lat: number; lng: number }>;
  },
): Promise<Activity | undefined> {
  const rows = await sql<DbActivityRow>(
    `update user_activities set
       name = $3, organisation_name = $4, keywords = $5, suitable_for_text = $6,
       description = $7, price_text = $8, source_url = $9, age_min = $10, age_max = $11,
       starts_at = $12, ends_at = $13, recurrence = $14, recurrence_ends_on = $15,
       published = $16, send_access = $17
     where id::text = $1 and owner_user_id = $2
     returning *`,
    [
      id,
      ownerUserId,
      input.name,
      input.organisationName,
      input.keywords,
      input.suitableForText || null,
      input.description,
      input.priceText,
      safeHttpUrl(input.sourceUrl) ?? "",
      input.ageMin,
      input.ageMax,
      input.startsAt,
      input.endsAt,
      input.recurrence ? JSON.stringify(input.recurrence) : null,
      input.recurrence ? input.recurrenceEndsOn : null,
      input.published,
      isSendAccess(input.sendAccess) ? input.sendAccess : DEFAULT_SEND_ACCESS,
    ],
  );
  const row = rows[0];
  if (!row) return undefined;
  await sql(`delete from activity_pins where activity_id = $1`, [row.id]);
  await insertPins(row.id, input.pins);
  return hydrateActivity(row);
}

/** Form prefill for the owner (also the template for "Reuse"). */
export function activityFormFromRecord(
  record: OwnActivityRecord,
  user: { displayName: string; email: string },
): ActivityFormData {
  const { row, pins } = record;
  const personal = user.displayName.trim() || user.email.split("@")[0] || "Neighbour";
  const isPersonal = !row.organisation_name || row.organisation_name === personal;
  const recurrence = (row.recurrence ?? null) as RecurrencePattern | null;
  return {
    name: row.name,
    posterIdentity: isPersonal ? "personal" : "home_business",
    businessName: isPersonal ? "" : row.organisation_name,
    keywords: (row.keywords ?? []).join(", "),
    suitableForText: row.suitable_for_text ?? "",
    description: row.description ?? "",
    priceText: row.price_text ?? "",
    sourceUrl: safeHttpUrl(row.source_url) ?? "",
    ageMin: row.age_min === null ? "" : String(row.age_min),
    ageMax: row.age_max === null ? "" : String(row.age_max),
    startsAt: row.starts_at ? new Date(row.starts_at).toISOString() : "",
    endsAt: row.ends_at ? new Date(row.ends_at).toISOString() : "",
    repeat: patternToRepeat(recurrence),
    repeatUntil: row.recurrence_ends_on ?? "",
    sendAccess: isSendAccess(row.send_access) ? row.send_access : DEFAULT_SEND_ACCESS,
    couponId: "",
    pins: pins.map((p) => ({
      label: p.label,
      description: p.description,
      lat: Number(p.lat),
      lng: Number(p.lng),
    })),
  };
}
