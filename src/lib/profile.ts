import { randomBytes } from "node:crypto";
import { sql } from "@/lib/db";
import {
  AVATAR_SIZE,
  checkAvatarUpload,
  type AvatarType,
} from "@/lib/avatar";
import { DEFAULT_LANGUAGE, type ProfileUpdate } from "@/lib/profile-input";
import { publicOrganisationId } from "@/lib/user-activities";

export interface Profile {
  email: string;
  displayName: string;
  bio: string;
  language: string;
  avatarUrl: string | null;
}

const KEY_RE = /^[0-9a-f]{32}$/;

export function avatarUrl(key: string | null | undefined): string | null {
  return key && KEY_RE.test(key) ? `/api/avatar/${key}` : null;
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const rows = await sql<{
    email: string;
    display_name: string;
    bio: string;
    language: string;
    avatar_key: string | null;
  }>(
    `select u.email, u.display_name, u.bio, u.language, a.key as avatar_key
     from users u left join user_avatars a on a.user_id = u.id
     where u.id = $1`,
    [userId],
  );
  const r = rows[0];
  if (!r) return null;
  return {
    email: r.email,
    displayName: r.display_name,
    bio: r.bio,
    language: r.language || DEFAULT_LANGUAGE,
    avatarUrl: avatarUrl(r.avatar_key),
  };
}

export async function updateProfile(userId: string, p: ProfileUpdate): Promise<void> {
  await sql(
    `update users set display_name = $1, bio = $2, language = $3 where id = $4`,
    [p.displayName, p.bio, p.language, userId],
  );
}

type SharpFn = typeof import("sharp").default;

async function loadSharp(): Promise<SharpFn | null> {
  try {
    return (await import("sharp")).default;
  } catch {
    return null;
  }
}

/**
 * Re-encodes to a small WebP when the image library is available, which also
 * drops metadata. Without it the already-validated original is stored.
 */
async function normalise(
  bytes: Uint8Array,
  type: AvatarType,
): Promise<{ data: Uint8Array; type: AvatarType } | null> {
  const sharp = await loadSharp();
  if (!sharp) return { data: bytes, type };
  try {
    const out = await sharp(bytes, { limitInputPixels: 16_777_216 })
      .rotate()
      .resize(AVATAR_SIZE, AVATAR_SIZE, { fit: "cover" })
      .webp({ quality: 82 })
      .toBuffer();
    return { data: out, type: "image/webp" };
  } catch {
    return null;
  }
}

export async function saveAvatar(
  userId: string,
  declaredType: string,
  bytes: Uint8Array,
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const check = checkAvatarUpload(declaredType, bytes);
  if (!check.ok) return check;
  const normalised = await normalise(bytes, check.type);
  if (!normalised) return { ok: false, error: "That image couldn't be read." };
  const key = randomBytes(16).toString("hex");
  await sql(
    `insert into user_avatars (user_id, key, content_type, data)
     values ($1, $2, $3, $4)
     on conflict (user_id) do update
       set key = excluded.key, content_type = excluded.content_type,
           data = excluded.data, updated_at = now()`,
    [userId, key, normalised.type, Buffer.from(normalised.data)],
  );
  return { ok: true, url: `/api/avatar/${key}` };
}

export async function removeAvatar(userId: string): Promise<void> {
  await sql(`delete from user_avatars where user_id = $1`, [userId]);
}

export async function getAvatarByKey(
  key: string,
): Promise<{ type: AvatarType; data: Uint8Array } | null> {
  if (!KEY_RE.test(key)) return null;
  const rows = await sql<{ content_type: AvatarType; data: Uint8Array }>(
    `select content_type, data from user_avatars where key = $1`,
    [key],
  );
  const r = rows[0];
  if (!r) return null;
  return { type: r.content_type, data: new Uint8Array(r.data) };
}

/** Public organiser details taken from the owner's profile. */
export async function getOrganiserProfileExtras(
  ownerUserId: string,
): Promise<{ bio: string; avatarUrl: string | null }> {
  const rows = await sql<{ bio: string; avatar_key: string | null }>(
    `select u.bio, a.key as avatar_key
     from users u left join user_avatars a on a.user_id = u.id where u.id = $1`,
    [ownerUserId],
  );
  return { bio: rows[0]?.bio ?? "", avatarUrl: avatarUrl(rows[0]?.avatar_key) };
}

/**
 * Deletes the account and everything it published. Published activities and
 * coupons are deleted, not anonymised. Steps are idempotent and the user row
 * goes last, so a failed attempt can simply be retried.
 */
export async function deleteAccount(userId: string): Promise<void> {
  const orgId = publicOrganisationId(userId);
  const activities = await sql<{ id: string; slug: string | null }>(
    `select id::text as id, slug from user_activities where owner_user_id = $1`,
    [userId],
  );
  const coupons = await sql<{ id: string; slug: string | null }>(
    `select id::text as id, slug from user_coupons where owner_user_id = $1`,
    [userId],
  );
  const activityIds = activities.flatMap((a) => (a.slug ? [a.id, a.slug] : [a.id]));
  const couponIds = coupons.flatMap((c) => (c.slug ? [c.id, c.slug] : [c.id]));

  // Other people's coupons attached 1:1 to this user's activities stay, unlinked,
  // which also frees those activities' unique link slot.
  await sql(
    `update user_coupons set activity_id = null
     where activity_id = any($1::text[]) and owner_user_id <> $2`,
    [activityIds, userId],
  );
  await sql(`delete from activity_likes where activity_id = any($1::text[])`, [activityIds]);
  await sql(`delete from activity_notifications where activity_id = any($1::text[])`, [activityIds]);
  await sql(`delete from activity_reports where activity_id = any($1::text[])`, [activityIds]);
  await sql(`delete from coupon_reports where coupon_id = any($1::text[])`, [couponIds]);
  await sql(
    `delete from hides
     where organiser_id = $1
        or (kind = 'activity' and target_id = any($2::text[]))
        or (kind = 'coupon' and target_id = any($3::text[]))`,
    [orgId, activityIds, couponIds],
  );
  await sql(`delete from activity_reports where user_id = $1`, [userId]);
  await sql(`delete from coupon_reports where user_id = $1`, [userId]);
  await sql(`delete from users where id = $1`, [userId]);
}

export async function saveOrganiserLogo(
  profileId: string,
  declaredType: string,
  bytes: Uint8Array,
): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const check = checkAvatarUpload(declaredType, bytes);
  if (!check.ok) return check;
  const normalised = await normalise(bytes, check.type);
  if (!normalised) return { ok: false, error: "That image couldn't be read." };
  const key = randomBytes(16).toString("hex");
  await sql(
    `insert into organiser_logos (profile_id, key, content_type, data)
     values ($1, $2, $3, $4)
     on conflict (profile_id) do update
       set key = excluded.key, content_type = excluded.content_type,
           data = excluded.data, updated_at = now()`,
    [profileId, key, normalised.type, Buffer.from(normalised.data)],
  );
  await sql(`update organiser_profiles set logo_key = $2 where id = $1`, [profileId, key]);
  return { ok: true, url: `/api/logo/${key}` };
}

export async function removeOrganiserLogo(profileId: string): Promise<void> {
  await sql(`delete from organiser_logos where profile_id = $1`, [profileId]);
  await sql(`update organiser_profiles set logo_key = null where id = $1`, [profileId]);
}

export async function getOrganiserLogoByKey(
  key: string,
): Promise<{ type: AvatarType; data: Uint8Array } | null> {
  if (!KEY_RE.test(key)) return null;
  const rows = await sql<{ content_type: AvatarType; data: Uint8Array }>(
    `select content_type, data from organiser_logos where key = $1`,
    [key],
  );
  const r = rows[0];
  if (!r) return null;
  return { type: r.content_type, data: new Uint8Array(r.data) };
}
