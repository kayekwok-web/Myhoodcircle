import "server-only";
import { activities as seedActivities, coupons as seedCoupons, getCouponByIdOrSlug } from "@/lib/data";
import { sql } from "@/lib/db";
import { resolveActivity } from "@/lib/resolve-activity";
import {
  getOrganiserBySlug,
  couponsByOrganiser,
  type OrganiserProfile,
} from "@/lib/organisers";
import {
  listOwnActivities,
  listPublishedUserActivities,
  publicOrganisationId,
  slugify,
} from "@/lib/user-activities";
import { publicDomain } from "@/lib/organiser-types";
import { getOrganiserProfileExtras } from "@/lib/profile";
import type { Activity, Coupon } from "@/lib/types";

export const MAX_COUPONS_PER_USER = 20;

type DbCouponRow = {
  id: string;
  slug: string;
  owner_user_id: string;
  title: string;
  merchant_name: string;
  offer: string;
  other_terms: string;
  valid_until: string | null;
  activity_id: string | null;
  published: boolean;
  organiser_profile_id?: string | null;
};

const COUPON_COLUMNS = `id, slug, owner_user_id, title, merchant_name, offer, other_terms,
  valid_until::text as valid_until, activity_id, published, organiser_profile_id`;

/** Public lists skip paused coupons and coupons of a profile waiting for its yearly check. */
const PUBLIC_COUPON = `published = true and paused_at is null and (organiser_profile_id is null or exists (
  select 1 from organiser_profiles p where p.id = user_coupons.organiser_profile_id and p.status = 'active'))`;

function toCoupon(row: DbCouponRow): Coupon {
  const organiserId = publicOrganisationId(row.owner_user_id);
  return {
    id: row.id,
    slug: row.slug,
    organiserSlug: organiserId,
    organiserId,
    title: row.title,
    merchantName: row.merchant_name,
    offer: row.offer,
    otherTerms: row.other_terms || undefined,
    validUntil: row.valid_until ?? undefined,
    activityId: row.activity_id ?? undefined,
    organiserProfileId: row.organiser_profile_id ?? undefined,
    draft: row.published ? undefined : true,
  };
}

export async function listUserCoupons(): Promise<Coupon[]> {
  const rows = await sql<DbCouponRow>(
    `select ${COUPON_COLUMNS} from user_coupons where ${PUBLIC_COUPON} order by created_at desc`,
  );
  return rows.map(toCoupon);
}

async function getUserCoupon(idOrSlug: string): Promise<Coupon | undefined> {
  const rows = await sql<DbCouponRow>(
    `select ${COUPON_COLUMNS} from user_coupons
     where ${PUBLIC_COUPON} and (id::text = $1 or slug = $1) limit 1`,
    [idOrSlug],
  );
  return rows[0] ? toCoupon(rows[0]) : undefined;
}

/** Seed data first, then organiser-posted coupons. */
export async function resolveCoupon(
  idOrSlug: string,
): Promise<Coupon | undefined> {
  return getCouponByIdOrSlug(idOrSlug) ?? (await getUserCoupon(idOrSlug));
}

/** The coupon attached to an activity, if any (one activity, one coupon). */
export async function resolveRelatedCoupon(
  activity: Activity,
): Promise<Coupon | undefined> {
  if (activity.couponId) return resolveCoupon(activity.couponId);
  const rows = await sql<DbCouponRow>(
    `select ${COUPON_COLUMNS} from user_coupons
     where published = true and activity_id = $1 limit 1`,
    [activity.id],
  );
  return rows[0] ? toCoupon(rows[0]) : undefined;
}

/** The activity a coupon is linked to, if any. */
export async function resolveRelatedActivity(
  coupon: Coupon,
): Promise<Activity | undefined> {
  return coupon.activityId ? resolveActivity(coupon.activityId) : undefined;
}

async function linkedActivityIds(): Promise<Set<string>> {
  const rows = await sql<{ activity_id: string }>(
    `select activity_id from user_coupons where activity_id is not null`,
  );
  const ids = new Set(rows.map((r) => r.activity_id));
  for (const a of seedActivities) if (a.couponId) ids.add(a.id);
  for (const c of seedCoupons) if (c.activityId) ids.add(c.activityId);
  return ids;
}

export type ActivityOption = {
  id: string;
  name: string;
  organisationName: string;
  profileId: string | null;
};
export type CouponOption = { id: string; title: string; merchantName: string };

/** Published activities that don't have a coupon yet. */
export async function listUnlinkedActivities(): Promise<ActivityOption[]> {
  const linked = await linkedActivityIds();
  const all = [...seedActivities, ...(await listPublishedUserActivities())];
  return all
    .filter((a) => a.published && !linked.has(a.id))
    .map((a) => ({
      id: a.id,
      name: a.name,
      organisationName: a.organisationName,
      profileId: a.organiser?.profileId ?? null,
    }));
}

/** Published activities this person posted that do not already have a coupon. */
export async function listOwnUnlinkedActivities(ownerUserId: string): Promise<ActivityOption[]> {
  const linked = await linkedActivityIds();
  const own = await listOwnActivities(ownerUserId);
  return own
    .filter((a) => a.published && !linked.has(a.id))
    .map((a) => ({
      id: a.id,
      name: a.name,
      organisationName: a.organisationName,
      profileId: a.organiser?.profileId ?? null,
    }));
}

/** The owner's activity, when it belongs to this posting profile. Draft coupons may link to a draft activity. */
export async function resolveOwnActivityForProfile(
  activityId: string,
  ownerUserId: string,
  profileId: string | null,
  options?: { allowUnpublished?: boolean },
): Promise<string> {
  const rows = await sql<{ id: string; organiser_profile_id: string | null }>(
    `select id::text as id, organiser_profile_id::text as organiser_profile_id
     from user_activities
     where (id::text = $1 or slug = $1) and owner_user_id = $2
       and ($3::boolean or published = true)
     limit 1`,
    [activityId, ownerUserId, Boolean(options?.allowUnpublished)],
  );
  const activity = rows[0];
  if (!activity) throw new LinkError("That activity was not found.");
  if (profileId && activity.organiser_profile_id === profileId) return activity.id;
  if (!profileId && !activity.organiser_profile_id) return activity.id;
  if (profileId && !activity.organiser_profile_id) {
    const defaults = await sql<{ is_default: boolean }>(
      `select is_default from organiser_profiles where id = $1 and owner_user_id = $2`,
      [profileId, ownerUserId],
    );
    if (defaults[0]?.is_default) return activity.id;
  }
  throw new LinkError("That activity belongs to a different profile.");
}

/** The signed-in user's own coupons that aren't attached to an activity yet. */
export async function listOwnUnlinkedCoupons(
  ownerUserId: string,
): Promise<CouponOption[]> {
  const rows = await sql<DbCouponRow>(
    `select ${COUPON_COLUMNS} from user_coupons
     where owner_user_id = $1 and published = true and activity_id is null
     order by created_at desc`,
    [ownerUserId],
  );
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    merchantName: r.merchant_name,
  }));
}

export class LinkError extends Error {}

export async function countUserCoupons(ownerUserId: string): Promise<number> {
  const rows = await sql<{ n: string }>(
    `select count(*)::text as n from user_coupons where owner_user_id = $1`,
    [ownerUserId],
  );
  return Number(rows[0]?.n ?? 0);
}

export async function createUserCoupon(input: {
  ownerUserId: string;
  title: string;
  merchantName: string;
  offer: string;
  otherTerms: string;
  validUntil: string | null;
  activityId: string | null;
  organiserProfileId?: string | null;
  published?: boolean;
}): Promise<Coupon> {
  if ((await countUserCoupons(input.ownerUserId)) >= MAX_COUPONS_PER_USER) {
    throw new LinkError(`You can post up to ${MAX_COUPONS_PER_USER} coupons.`);
  }

  let activityId: string | null = null;
  if (input.activityId) {
    const id = await resolveOwnActivityForProfile(
      input.activityId,
      input.ownerUserId,
      input.organiserProfileId || null,
      { allowUnpublished: input.published === false },
    );
    if ((await linkedActivityIds()).has(id)) {
      throw new LinkError("That activity already has a coupon.");
    }
    activityId = id;
  }

  try {
    const rows = await sql<DbCouponRow>(
      `insert into user_coupons
         (slug, owner_user_id, title, merchant_name, offer, other_terms, valid_until, activity_id, published,
          organiser_profile_id)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       returning ${COUPON_COLUMNS}`,
      [
        slugify(input.title),
        input.ownerUserId,
        input.title,
        input.merchantName,
        input.offer,
        input.otherTerms,
        input.validUntil,
        activityId,
        input.published ?? true,
        input.organiserProfileId || null,
      ],
    );
    return toCoupon(rows[0]);
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      throw new LinkError("That activity already has a coupon.");
    }
    throw error;
  }
}

/** Attach the owner's unlinked coupon to an activity. False if it was not free. */
export async function attachCouponToActivity(
  couponId: string,
  activityId: string,
  ownerUserId: string,
): Promise<boolean> {
  try {
    const rows = await sql<{ id: string }>(
      `update user_coupons set activity_id = $2
       where id::text = $1 and owner_user_id = $3 and published = true
         and activity_id is null
       returning id`,
      [couponId, activityId, ownerUserId],
    );
    return rows.length === 1;
  } catch (error) {
    if ((error as { code?: string }).code === "23505") return false;
    throw error;
  }
}

export async function ownCouponIsFree(
  couponId: string,
  ownerUserId: string,
): Promise<boolean> {
  const rows = await sql<{ id: string }>(
    `select id from user_coupons
     where id::text = $1 and owner_user_id = $2 and published = true
       and activity_id is null`,
    [couponId, ownerUserId],
  );
  return rows.length === 1;
}

/** Seed profile, or a minimal profile for someone who has posted coupons. */
export async function resolveOrganiser(
  slug: string,
): Promise<{ profile: OrganiserProfile; coupons: Coupon[] } | undefined> {
  const seed = getOrganiserBySlug(slug);
  if (seed) return { profile: seed, coupons: couponsByOrganiser(slug) };
  if (!/^org-[0-9a-f]{16}$/.test(slug)) return undefined;
  const rows = await sql<DbCouponRow>(
    `select ${COUPON_COLUMNS} from user_coupons where ${PUBLIC_COUPON} order by created_at desc`,
  );
  const mine = rows.filter((r) => publicOrganisationId(r.owner_user_id) === slug);
  if (mine.length === 0) return undefined;
  const extras = await getOrganiserProfileExtras(mine[0].owner_user_id);
  const profileId = mine.find((r) => r.organiser_profile_id)?.organiser_profile_id;
  const badge = profileId
    ? (
        await sql<{ email: string; show_domain: boolean; hide_personal_part: boolean; verified_at: string | null }>(
          `select email, show_domain, hide_personal_part, verified_at::text as verified_at from organiser_profiles where id = $1`,
          [profileId],
        )
      )[0]
    : undefined;
  return {
    profile: {
      slug,
      name: mine[0].merchant_name,
      domain: badge
        ? publicDomain({ email: badge.email, showDomain: badge.show_domain, hidePersonalPart: badge.hide_personal_part, verifiedAt: badge.verified_at })
        : null,
      bio: extras.bio,
      links: [],
      avatarUrl: extras.avatarUrl,
    },
    coupons: mine.map(toCoupon),
  };
}

export async function listOwnCoupons(ownerUserId: string): Promise<Coupon[]> {
  const rows = await sql<DbCouponRow>(
    `select ${COUPON_COLUMNS} from user_coupons where owner_user_id = $1 order by created_at desc`,
    [ownerUserId],
  );
  return rows.map(toCoupon);
}

/** Owner-scoped read, drafts included. */
export async function getOwnCoupon(
  idOrSlug: string,
  ownerUserId: string,
): Promise<Coupon | undefined> {
  const rows = await sql<DbCouponRow>(
    `select ${COUPON_COLUMNS} from user_coupons
     where (id::text = $1 or slug = $1) and owner_user_id = $2 limit 1`,
    [idOrSlug, ownerUserId],
  );
  return rows[0] ? toCoupon(rows[0]) : undefined;
}

/** A coupon for an authorised tester: published or not. */
export async function getCouponForTester(
  idOrSlug: string,
): Promise<Coupon | undefined> {
  const rows = await sql<DbCouponRow>(
    `select ${COUPON_COLUMNS} from user_coupons where id::text = $1 or slug = $1 limit 1`,
    [idOrSlug],
  );
  return rows[0] ? toCoupon(rows[0]) : undefined;
}

export async function updateUserCoupon(
  id: string,
  ownerUserId: string,
  input: {
    title: string;
    merchantName: string;
    offer: string;
    otherTerms: string;
    validUntil: string | null;
    activityId: string | null;
    published: boolean;
  },
): Promise<Coupon | undefined> {
  const existing = await getOwnCoupon(id, ownerUserId);
  if (!existing) return undefined;

  let activityId: string | null = null;
  if (input.activityId) {
    if (input.activityId !== existing.activityId) {
      const id = await resolveOwnActivityForProfile(
        input.activityId,
        ownerUserId,
        existing.organiserProfileId ?? null,
      );
      if ((await linkedActivityIds()).has(id)) {
        throw new LinkError("That activity already has a coupon.");
      }
      activityId = id;
    } else {
      activityId = input.activityId;
    }
  }

  try {
    const rows = await sql<DbCouponRow>(
      `update user_coupons set title = $3, merchant_name = $4, offer = $5, other_terms = $6,
         valid_until = $7, activity_id = $8, published = $9
       where id::text = $1 and owner_user_id = $2
       returning ${COUPON_COLUMNS}`,
      [
        existing.id,
        ownerUserId,
        input.title,
        input.merchantName,
        input.offer,
        input.otherTerms,
        input.validUntil,
        activityId,
        input.published,
      ],
    );
    return rows[0] ? toCoupon(rows[0]) : undefined;
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      throw new LinkError("That activity already has a coupon.");
    }
    throw error;
  }
}
