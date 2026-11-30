import { DEFAULT_SEND_ACCESS, isSendAccess } from "@/lib/send-access";
import { createHash } from "node:crypto";
import type { ParsedActivity } from "@/lib/activity-input";
import { EMPTY_CONTACT, isLocationTag, isPinScope, isPointType, publicContact, specialAgesFromTags, tagsFromForm, type ContactForm } from "@/lib/activity-spec";
import { sql } from "@/lib/db";
import { safeHttpUrl } from "@/lib/links";
import { DEFAULT_PATTERN, type ActivityFormData } from "@/lib/activity-form";
import { publicDomain } from "@/lib/organiser-types";
import { appDb } from "@/lib/app-db";
import { resolvePinLocations } from "@/lib/location-db";
import { expandSchedule, type OccurrenceChange } from "@/lib/occurrence-overrides";
import { isBookingMode, priceRowsToAgeRules } from "@/lib/price-rows";
import type { AccessibilityTag, Activity, Place, PriceRow, RecurrencePattern, UsefulLink } from "@/lib/types";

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
  organiser_profile_id?: string | null;
  category?: string | null;
  category_other?: string | null;
  notes?: string | null;
  all_day?: boolean | null;
  age_tags?: string[] | null;
  wheelchair?: string | null;
  facilities?: string[] | null;
  price_kind?: string | null;
  price_amount?: string | null;
  price_from?: boolean | null;
  booking_url?: string | null;
  booking_phone?: string | null;
  location_detail?: string | null;
  location_label?: string | null;
  contact?: Partial<ContactForm> | null;
  recurrence_count?: number | null;
  recurrence_skip?: string[] | null;
  notify_savers?: boolean | null;
  highlights?: string | null;
  price_rows?: PriceRow[] | null;
  booking_mode?: string | null;
  location_tags?: string[] | null;
  location_tags_other?: string | null;
  occurrence_changes?: OccurrenceChange[] | null;
  cancelled_at?: string | null;
  profile_kind?: string | null;
  profile_status?: string | null;
  profile_email?: string | null;
  profile_show_domain?: boolean | null;
  profile_hide_personal?: boolean | null;
  profile_verified_at?: string | null;
};

export type DbPinRow = {
  id: string;
  activity_id: string;
  label: string;
  description: string;
  lat: number;
  lng: number;
  sort_order: number;
  point_type?: string | null;
  scope?: string | null;
  address?: string | null;
  location_id?: string | null;
};

export function slugify(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return `${base || "activity"}-${Date.now().toString(36)}`;
}

/** Activity rows plus the organiser profile that posted them. */
const ACTIVITY_SELECT = `select a.*, p.kind as profile_kind, p.status as profile_status,
       p.email as profile_email, p.show_domain as profile_show_domain, p.hide_personal_part as profile_hide_personal,
       p.verified_at as profile_verified_at
     from user_activities a
     left join organiser_profiles p on p.id = a.organiser_profile_id`;

/** Public lists and pages never show activities of a hidden profile. */
const PUBLIC_FILTER = `a.published = true and (a.organiser_profile_id is null or p.status = 'active')`;

export async function listPublishedUserActivities(): Promise<Activity[]> {
  const rows = await sql<DbActivityRow>(
    `${ACTIVITY_SELECT} where ${PUBLIC_FILTER} and a.cancelled_at is null order by a.created_at desc`,
  );
  const activities: Activity[] = [];
  for (const row of rows) {
    activities.push(await hydrateActivity(row));
  }
  return activities;
}

/** Detail page: a cancelled activity still opens (with a banner); a hidden profile's does not. */
export async function getUserActivityBySlugOrId(
  idOrSlug: string,
  options: { includeUnpublished?: boolean } = {},
): Promise<Activity | undefined> {
  const rows = await sql<DbActivityRow>(
    `${ACTIVITY_SELECT}
     where (a.id::text = $1 or a.slug = $1) and ($2::boolean or (${PUBLIC_FILTER}))
     limit 1`,
    [idOrSlug, Boolean(options.includeUnpublished)],
  );
  if (!rows[0]) return undefined;
  return hydrateActivity(rows[0]);
}

function sourceLinksFromUrl(url: string | null | undefined, bookingUrl: string | null | undefined): UsefulLink[] {
  const links: UsefulLink[] = [];
  const safe = safeHttpUrl(url);
  if (safe) links.push({ id: "source", type: "event_website", label: "Source", url: safe });
  const booking = safeHttpUrl(bookingUrl);
  if (booking) links.push({ id: "booking", type: "booking", label: "Book", url: booking });
  return links;
}

async function hydrateActivity(row: DbActivityRow): Promise<Activity> {
  const pins = await sql<DbPinRow>(
    `select * from activity_pins where activity_id = $1 order by sort_order asc, created_at asc`,
    [row.id],
  );
  const places: Place[] = pins.map((pin, index) => ({
    id: pin.id,
    name: pin.label,
    type: isPointType(pin.point_type) ? pin.point_type : "other",
    lat: Number(pin.lat),
    lng: Number(pin.lng),
    address: pin.address || undefined,
    note: pin.description || undefined,
    primary: index === 0,
  }));

  const startsAt = row.starts_at ? new Date(row.starts_at).toISOString() : new Date().toISOString();
  const endsAt = row.ends_at
    ? new Date(row.ends_at).toISOString()
    : new Date(Date.parse(startsAt) + 2 * 60 * 60 * 1000).toISOString();

  const repeats = Boolean(row.recurrence && row.starts_at);
  const description = row.description?.trim() || undefined;
  const priceText = row.price_text?.trim() || undefined;
  const ageTags = row.age_tags ?? [];
  const facilities = row.facilities ?? [];
  const skip = row.recurrence_skip ?? [];
  const priceKind = (row.price_kind ?? "") as "" | "free" | "paid" | "donation";
  const priceRows = Array.isArray(row.price_rows) ? row.price_rows : [];
  const bookingMode = isBookingMode(row.booking_mode) ? row.booking_mode : "drop_in";
  const changes = Array.isArray(row.occurrence_changes) ? row.occurrence_changes : [];
  const tags = new Set<AccessibilityTag>(tagsFromForm({ wheelchair: row.wheelchair ?? "", facilities, priceKind }));
  for (const tag of row.location_tags ?? []) if (isLocationTag(tag)) tags.add(tag);
  if (tags.has("free_parking")) tags.add("parking");
  if (bookingMode === "drop_in") tags.add("drop_in");

  const organiser = row.organiser_profile_id
    ? {
        profileId: row.organiser_profile_id,
        kind: row.profile_kind ?? "myself",
        domain: publicDomain({
          email: row.profile_email ?? "",
          showDomain: Boolean(row.profile_show_domain),
          hidePersonalPart: row.profile_hide_personal !== false,
          verifiedAt: row.profile_verified_at ?? null,
        }),
      }
    : undefined;

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    organisationId: publicOrganisationId(row.owner_user_id),
    organisationName: row.organisation_name,
    categoryIds: [row.category || "cat-community"],
    keywords: row.keywords ?? [],
    tags: [...tags],
    sendAccess: isSendAccess(row.send_access) ? row.send_access : DEFAULT_SEND_ACCESS,
    suitableForText: row.suitable_for_text ?? undefined,
    description,
    priceText,
    ageMin: row.age_min ?? undefined,
    ageMax: row.age_max ?? undefined,
    ageSpecial: specialAgesFromTags(ageTags),
    ageRules:
      priceRows.length > 0
        ? priceRowsToAgeRules(priceRows)
        : priceText
          ? [{ kind: "price", amount: 0, currency: "GBP", note: priceText }]
          : [],
    places,
    links: sourceLinksFromUrl(row.source_url, row.booking_url),
    recurrence: repeats ? row.recurrence ?? undefined : undefined,
    recurrenceEndsOn: repeats ? row.recurrence_ends_on ?? undefined : undefined,
    recurrenceExceptions: repeats && skip.length > 0 ? skip : undefined,
    occurrences: expandSchedule({
      idPrefix: `occ-${row.id}`,
      startsAt,
      endsAt,
      pattern: repeats ? (row.recurrence as RecurrencePattern) : null,
      endsOn: row.recurrence_ends_on,
      count: row.recurrence_count,
      skip,
      changes,
      includePast: !repeats,
      limit: repeats ? 8 : 50,
    }),
    published: row.published,
    status: row.published ? "published" : "draft",
    organiser,
    ageTags,
    wheelchair: row.wheelchair || undefined,
    facilities,
    price: priceKind
      ? { kind: priceKind, amount: row.price_amount || undefined, from: Boolean(row.price_from) }
      : undefined,
    bookingUrl: safeHttpUrl(row.booking_url) ?? undefined,
    bookingPhone: row.booking_phone?.trim() || undefined,
    locationDetail: row.location_detail?.trim() || undefined,
    bookingMode,
    highlights: row.highlights?.trim() || undefined,
    placeNotes: row.location_tags_other?.trim() || undefined,
    priceRows: priceRows.length > 0 ? priceRows : undefined,
    notes: row.notes?.trim() || undefined,
    contact: publicContact(row.contact),
    allDay: Boolean(row.all_day),
    cancelledAt: row.cancelled_at ? new Date(row.cancelled_at).toISOString() : undefined,
  };
}

export type ActivityWrite = ParsedActivity & {
  organisationName: string;
  published: boolean;
};

const WRITE_COLUMNS = `name, organisation_name, organiser_profile_id, category, keywords, suitable_for_text,
  description, notes, price_text, price_kind, price_amount, price_from, booking_url, source_url,
  age_min, age_max, age_tags, send_access, wheelchair, facilities, starts_at, ends_at, all_day,
  recurrence, recurrence_ends_on, recurrence_count, recurrence_skip, location_label, contact,
  notify_savers, published, highlights, price_rows, booking_mode, location_tags,
  location_tags_other, occurrence_changes, booking_phone, location_detail, category_other`;

function writeValues(input: ActivityWrite, profileId: string | null): unknown[] {
  return [
    input.name.trim(),
    input.organisationName.trim(),
    profileId,
    input.categoryId,
    input.keywords,
    input.suitableForText || null,
    input.description,
    input.notes,
    input.priceText,
    input.priceKind,
    input.priceAmount,
    input.priceFrom,
    input.bookingUrl,
    safeHttpUrl(input.sourceUrl) ?? "",
    input.ageMin,
    input.ageMax,
    input.ageTags,
    isSendAccess(input.sendAccess) ? input.sendAccess : DEFAULT_SEND_ACCESS,
    input.wheelchair,
    input.facilities,
    input.startsAt || null,
    input.endsAt || null,
    input.allDay,
    input.recurrence ? JSON.stringify(input.recurrence) : null,
    input.recurrence ? input.recurrenceEndsOn || null : null,
    input.recurrence ? input.recurrenceCount : null,
    input.recurrence ? input.recurrenceSkip : [],
    input.locationLabel,
    JSON.stringify(input.contact),
    input.notifySavers,
    input.published,
    input.highlights,
    JSON.stringify(input.priceRows),
    input.bookingMode,
    input.locationTags,
    input.locationTagsOther,
    JSON.stringify(input.occurrenceChanges),
    input.bookingPhone,
    input.locationDetail,
    input.categoryOther,
  ];
}

async function insertPins(activityId: string, ownerUserId: string, pins: ParsedActivity["pins"]) {
  const linked = await resolvePinLocations(appDb, ownerUserId, pins);
  let order = 0;
  for (const pin of linked) {
    await sql(
      `insert into activity_pins (activity_id, label, description, lat, lng, sort_order, point_type, scope, location_id, address)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [
        activityId,
        pin.label.trim() || "Point",
        pin.description?.trim() || "",
        pin.lat,
        pin.lng,
        order++,
        pin.type,
        pin.scope,
        pin.locationId,
        pin.address,
      ],
    );
  }
}

export async function createUserActivity(
  input: ActivityWrite & { ownerUserId: string; organiserProfileId: string },
): Promise<Activity> {
  if (input.published && !input.pins.length) {
    throw new Error("Please choose a location.");
  }
  const values = writeValues(input, input.organiserProfileId || null);
  const placeholders = values.map((_, i) => `$${i + 3}`).join(",");
  const rows = await sql<DbActivityRow>(
    `insert into user_activities (slug, owner_user_id, ${WRITE_COLUMNS})
     values ($1,$2,${placeholders})
     returning *`,
    [slugify(input.name), input.ownerUserId, ...values],
  );
  await insertPins(rows[0].id, input.ownerUserId, input.pins);
  return (await getUserActivityBySlugOrId(rows[0].id, { includeUnpublished: true })) as Activity;
}

export type OwnActivityRecord = {
  row: DbActivityRow;
  pins: DbPinRow[];
};

async function pinsFor(activityId: string): Promise<DbPinRow[]> {
  return sql<DbPinRow>(
    `select * from activity_pins where activity_id = $1 order by sort_order asc, created_at asc`,
    [activityId],
  );
}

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
  return { row: rows[0], pins: await pinsFor(rows[0].id) };
}

/** Read for a co-organiser who has accepted an invitation. */
export async function getCoOrganisedActivityRecord(
  idOrSlug: string,
  userId: string,
): Promise<OwnActivityRecord | undefined> {
  const rows = await sql<DbActivityRow>(
    `select a.* from user_activities a
     join activity_co_organisers c on c.activity_id = a.id and c.user_id = $2 and c.status = 'accepted'
     where (a.id::text = $1 or a.slug = $1) limit 1`,
    [idOrSlug, userId],
  );
  if (!rows[0]) return undefined;
  return { row: rows[0], pins: await pinsFor(rows[0].id) };
}

function withoutDates(activity: Activity, row: DbActivityRow): Activity {
  // A draft with no start time has no real date; don't show the placeholder one.
  return row.starts_at ? activity : { ...activity, occurrences: [] };
}

/** The owner's activities, hidden-profile ones included (My Schedule shows them so they can be copied). */
export async function listOwnActivities(ownerUserId: string): Promise<Activity[]> {
  const rows = await sql<DbActivityRow>(
    `${ACTIVITY_SELECT} where a.owner_user_id = $1 order by a.created_at desc`,
    [ownerUserId],
  );
  const out: Activity[] = [];
  for (const row of rows) out.push(withoutDates(await hydrateActivity(row), row));
  return out;
}

export async function listCoOrganisedActivities(userId: string): Promise<Activity[]> {
  const rows = await sql<DbActivityRow>(
    `${ACTIVITY_SELECT}
     join activity_co_organisers c on c.activity_id = a.id and c.user_id = $1 and c.status = 'accepted'
     order by a.created_at desc`,
    [userId],
  );
  const out: Activity[] = [];
  for (const row of rows) out.push(withoutDates(await hydrateActivity(row), row));
  return out;
}

export async function countOwnActivities(ownerUserId: string): Promise<number> {
  const rows = await sql<{ n: string }>(
    `select count(*)::text as n from user_activities where owner_user_id = $1`,
    [ownerUserId],
  );
  return Number(rows[0]?.n ?? 0);
}

/** Owner edit: every field. Undefined if the activity is not theirs. */
export async function updateUserActivity(
  id: string,
  ownerUserId: string,
  input: ActivityWrite,
): Promise<Activity | undefined> {
  const values = writeValues(input, input.organiserProfileId || null);
  const sets = WRITE_COLUMNS.split(",").map((c, i) => `${c.trim()} = $${i + 3}`).join(", ");
  const rows = await sql<DbActivityRow>(
    `update user_activities set ${sets}
     where id::text = $1 and owner_user_id = $2
     returning *`,
    [id, ownerUserId, ...values],
  );
  if (!rows[0]) return undefined;
  await sql(`delete from activity_pins where activity_id = $1`, [rows[0].id]);
  await insertPins(rows[0].id, ownerUserId, input.pins);
  return getUserActivityBySlugOrId(rows[0].id, { includeUnpublished: true });
}

/**
 * Co-organiser edit: the SQL itself only touches content columns, so even a
 * bug in the caller cannot change the title, price, organiser or publish state.
 */
export async function updateCoOrganisedActivity(
  id: string,
  userId: string,
  input: ActivityWrite,
): Promise<Activity | undefined> {
  const rows = await sql<DbActivityRow>(
    `update user_activities a set
       description = $3, notes = $4, age_min = $5, age_max = $6, age_tags = $7, send_access = $8,
       wheelchair = $9, facilities = $10, starts_at = $11, ends_at = $12, all_day = $13,
       recurrence = $14, recurrence_ends_on = $15, recurrence_count = $16, recurrence_skip = $17,
       location_label = $18, contact = $19, notify_savers = $20, highlights = $21,
       location_tags = $22, location_tags_other = $23, occurrence_changes = $24, location_detail = $25
     where a.id::text = $1
       and exists (select 1 from activity_co_organisers c
                   where c.activity_id = a.id and c.user_id = $2 and c.status = 'accepted')
     returning a.*`,
    [
      id,
      userId,
      input.description,
      input.notes,
      input.ageMin,
      input.ageMax,
      input.ageTags,
      isSendAccess(input.sendAccess) ? input.sendAccess : DEFAULT_SEND_ACCESS,
      input.wheelchair,
      input.facilities,
      input.startsAt || null,
      input.endsAt || null,
      input.allDay,
      input.recurrence ? JSON.stringify(input.recurrence) : null,
      input.recurrence ? input.recurrenceEndsOn || null : null,
      input.recurrence ? input.recurrenceCount : null,
      input.recurrence ? input.recurrenceSkip : [],
      input.locationLabel,
      JSON.stringify(input.contact),
      input.notifySavers,
      input.highlights,
      input.locationTags,
      input.locationTagsOther,
      JSON.stringify(input.occurrenceChanges),
      input.locationDetail,
    ],
  );
  if (!rows[0]) return undefined;
  await sql(`delete from activity_pins where activity_id = $1`, [rows[0].id]);
  await insertPins(rows[0].id, userId, input.pins);
  return getUserActivityBySlugOrId(rows[0].id, { includeUnpublished: true });
}

/** Marks the activity cancelled (owner or accepted co-organiser; the caller checked the role). */
export async function cancelActivityRecord(id: string): Promise<DbActivityRow | undefined> {
  const rows = await sql<DbActivityRow>(
    `update user_activities set cancelled_at = now()
     where id::text = $1 and published = true and cancelled_at is null returning *`,
    [id],
  );
  return rows[0];
}

/** Form prefill for the owner or a co-organiser (also the template for "Copy"). */
export function activityFormFromRecord(record: OwnActivityRecord): ActivityFormData {
  const { row, pins } = record;
  const recurrence = (row.recurrence ?? null) as RecurrencePattern | null;
  const contact = { ...EMPTY_CONTACT, ...(row.contact ?? {}) };
  return {
    organiserProfileId: row.organiser_profile_id ?? "",
    locationLabel: row.location_label ?? "",
    locationDetail: row.location_detail ?? "",
    pins: pins.map((p) => ({
      label: p.label,
      description: p.description,
      lat: Number(p.lat),
      lng: Number(p.lng),
      type: isPointType(p.point_type) ? p.point_type : "other",
      scope: isPinScope(p.scope) ? p.scope : "activity",
      address: p.address ?? "",
      locationId: p.location_id ?? "",
    })),
    name: row.name,
    categoryId: row.category ?? "",
    categoryOther: row.category_other ?? "",
    highlights: row.highlights ?? "",
    description: row.description ?? "",
    startsAt: row.starts_at ? new Date(row.starts_at).toISOString() : "",
    endsAt: row.ends_at ? new Date(row.ends_at).toISOString() : "",
    allDay: Boolean(row.all_day),
    schedule: recurrence ? "recurring" : "single",
    pattern: recurrence ?? DEFAULT_PATTERN,
    repeatUntil: row.recurrence_ends_on ?? "",
    repeatCount: row.recurrence_count ? String(row.recurrence_count) : "",
    skipDates: row.recurrence_skip ?? [],
    occurrenceChanges: Array.isArray(row.occurrence_changes) ? row.occurrence_changes : [],
    ageTags: row.age_tags ?? [],
    sendAccess: isSendAccess(row.send_access) ? row.send_access : DEFAULT_SEND_ACCESS,
    wheelchair: row.wheelchair ?? "",
    facilities: row.facilities ?? [],
    priceRows: Array.isArray(row.price_rows) ? row.price_rows : [],
    bookingMode: isBookingMode(row.booking_mode) ? row.booking_mode : "drop_in",
    bookingUrl: safeHttpUrl(row.booking_url) ?? (row.booking_phone?.trim() || ""),
    locationTags: row.location_tags ?? [],
    locationTagsOther: row.location_tags_other ?? "",
    notes: row.notes ?? "",
    contact,
    notifySavers: row.notify_savers ?? true,
    couponId: "",
    keywords: (row.keywords ?? []).join(", "),
    suitableForText: row.suitable_for_text ?? "",
    sourceUrl: safeHttpUrl(row.source_url) ?? "",
    ageMin: row.age_min === null ? "" : String(row.age_min),
    ageMax: row.age_max === null ? "" : String(row.age_max),
  };
}
