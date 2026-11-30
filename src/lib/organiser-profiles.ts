import type { Db } from "./db-port.ts";
import { enqueueEmail } from "./email-queue.ts";
import { verificationCodeEmail, type MailContext } from "./mail-templates.ts";
import {
  MAX_CUSTOM_PROFILES,
  needsEmailVerification,
  PROFILE_LIMIT_MESSAGE,
  type OrganiserProfile,
  type ProfileInput,
} from "./organiser-types.ts";
import {
  CODE_TTL_MS,
  MAX_CODE_ATTEMPTS,
  canIssueCode,
  codesMatch,
  generateCode,
  hashCode,
} from "./verification-code.ts";
import { defaultShowDomain, isValidEmail, normaliseEmail } from "./webmail.ts";

type Row = {
  id: string;
  kind: OrganiserProfile["kind"];
  organiser_name: string;
  email: string;
  show_domain: boolean;
  hide_personal_part: boolean;
  hide_email_from_public: boolean;
  default_address: string;
  default_phone: string;
  default_website: string;
  logo_key: string | null;
  is_default: boolean;
  status: OrganiserProfile["status"];
  verified_at: Date | string | null;
  last_verified_at: Date | string | null;
};

export const PROFILE_COLUMNS = `id, kind, organiser_name, email, show_domain, hide_personal_part, hide_email_from_public, default_address,
  default_phone, default_website, logo_key, is_default, status, verified_at, last_verified_at`;

const iso = (value: Date | string | null): string | null =>
  value === null ? null : new Date(value).toISOString();

export function toProfile(row: Row): OrganiserProfile {
  return {
    id: row.id,
    kind: row.kind,
    organiserName: row.organiser_name,
    email: row.email,
    showDomain: row.show_domain,
    hidePersonalPart: row.hide_personal_part,
    hideEmailFromPublic: row.hide_email_from_public,
    defaultAddress: row.default_address,
    defaultPhone: row.default_phone,
    defaultWebsite: row.default_website,
    logoUrl: row.logo_key ? `/api/logo/${row.logo_key}` : null,
    isDefault: row.is_default,
    status: row.status,
    verifiedAt: iso(row.verified_at),
    lastVerifiedAt: iso(row.last_verified_at),
  };
}

/** Myself comes first, then profiles in the order they were created. */
export async function listProfiles(db: Db, userId: string): Promise<OrganiserProfile[]> {
  const rows = await db.query<Row>(
    `select ${PROFILE_COLUMNS} from organiser_profiles where owner_user_id = $1
     order by is_default desc, created_at, id`,
    [userId],
  );
  return rows.map(toProfile);
}

export async function getOwnProfile(
  db: Db,
  userId: string,
  profileId: string,
): Promise<OrganiserProfile | null> {
  const rows = await db.query<Row>(
    `select ${PROFILE_COLUMNS} from organiser_profiles where owner_user_id = $1 and id = $2`,
    [userId, profileId],
  );
  return rows[0] ? toProfile(rows[0]) : null;
}

export async function ensureMyselfProfile(
  db: Db,
  user: { id: string; email: string; displayName: string },
): Promise<OrganiserProfile> {
  const email = normaliseEmail(user.email);
  await db.query(
    `insert into account_verified_emails (user_id, email) values ($1, $2) on conflict do nothing`,
    [user.id, email],
  );
  await db.query(
    `insert into organiser_profiles
       (owner_user_id, kind, organiser_name, email, show_domain, is_default, verified_at, last_verified_at)
     values ($1, 'myself', $2, $3, false, true, now(), now())
     on conflict do nothing`,
    [user.id, user.displayName.trim() || email.split("@")[0], email],
  );
  const rows = await db.query<Row>(
    `select ${PROFILE_COLUMNS} from organiser_profiles where owner_user_id = $1 and is_default`,
    [user.id],
  );
  return toProfile(rows[0]);
}

export async function isEmailVerifiedForUser(
  db: Db,
  userId: string,
  email: string,
): Promise<boolean> {
  const rows = await db.query(
    `select 1 from account_verified_emails where user_id = $1 and email = $2`,
    [userId, normaliseEmail(email)],
  );
  return rows.length > 0;
}

export type IssueResult =
  | { status: "already_verified" }
  | { status: "sent"; expiresAt: Date }
  | { status: "invalid_email" }
  | { status: "too_soon"; retryAfterSeconds: number }
  | { status: "rate_limited" };

/** Starts email verification. The code goes through the queue, never inline. */
export async function issueEmailCode(
  db: Db,
  input: { userId: string; email: string; organiserName?: string; secret: string; ctx: MailContext },
  now: Date = new Date(),
): Promise<IssueResult> {
  const email = normaliseEmail(input.email);
  if (!isValidEmail(email)) return { status: "invalid_email" };
  if (await isEmailVerifiedForUser(db, input.userId, email)) return { status: "already_verified" };

  const hourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const recent = await db.query<{ created_at: Date | string }>(
    `select created_at from email_verification_codes
     where user_id = $1 and email = $2 and created_at > $3`,
    [input.userId, email, hourAgo],
  );
  const userCount = await db.query<{ n: number | string }>(
    `select count(*) as n from email_verification_codes where user_id = $1 and created_at > $2`,
    [input.userId, hourAgo],
  );
  const decision = canIssueCode(
    now,
    recent.map((r) => new Date(r.created_at)),
    Number(userCount[0]?.n ?? 0),
  );
  if (!decision.ok) {
    return decision.reason === "too_soon"
      ? { status: "too_soon", retryAfterSeconds: decision.retryAfterSeconds }
      : { status: "rate_limited" };
  }

  const code = generateCode();
  const expiresAt = new Date(now.getTime() + CODE_TTL_MS);
  await db.query(
    `update email_verification_codes set consumed_at = $3
     where user_id = $1 and email = $2 and consumed_at is null`,
    [input.userId, email, now],
  );
  const inserted = await db.query<{ id: number | string }>(
    `insert into email_verification_codes (user_id, email, code_hash, expires_at, created_at)
     values ($1, $2, $3, $4, $5) returning id`,
    [input.userId, email, hashCode(code, input.userId, email, input.secret), expiresAt, now],
  );
  const mail = verificationCodeEmail({ code, organiserName: input.organiserName }, input.ctx);
  await enqueueEmail(
    db,
    {
      kind: "verification_code",
      to: email,
      toUserId: input.userId,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      priority: 1,
      maxAttempts: 3,
      dedupeKey: `code:${inserted[0].id}`,
    },
    now,
  );
  return { status: "sent", expiresAt };
}

export type CheckResult = { ok: true } | { ok: false; error: string };

export async function checkEmailCode(
  db: Db,
  input: { userId: string; email: string; code: string; secret: string },
  now: Date = new Date(),
): Promise<CheckResult> {
  const email = normaliseEmail(input.email);
  const rows = await db.query<{
    id: number | string;
    code_hash: string;
    expires_at: Date | string;
    attempts: number;
  }>(
    `select id, code_hash, expires_at, attempts from email_verification_codes
     where user_id = $1 and email = $2 and consumed_at is null
     order by created_at desc limit 1`,
    [input.userId, email],
  );
  const row = rows[0];
  if (!row || new Date(row.expires_at).getTime() < now.getTime()) {
    return { ok: false, error: "That code has expired. Please ask for a new one." };
  }
  if (row.attempts >= MAX_CODE_ATTEMPTS) {
    return { ok: false, error: "Too many wrong attempts. Please ask for a new code." };
  }
  const given = hashCode(input.code.trim(), input.userId, email, input.secret);
  if (!codesMatch(row.code_hash, given)) {
    await db.query(`update email_verification_codes set attempts = attempts + 1 where id = $1`, [row.id]);
    return { ok: false, error: "That code isn't right. Please check it and try again." };
  }
  await db.query(`update email_verification_codes set consumed_at = $2 where id = $1`, [row.id, now]);
  await db.query(
    `insert into account_verified_emails (user_id, email, verified_at) values ($1, $2, $3)
     on conflict (user_id, email) do update set verified_at = excluded.verified_at`,
    [input.userId, email, now],
  );
  return { ok: true };
}

export type ProfileResult =
  | { ok: true; profile: OrganiserProfile }
  | { ok: false; error: string; code?: "email_unverified" | "limit" };

export async function createProfile(
  db: Db,
  userId: string,
  input: ProfileInput,
  now: Date = new Date(),
): Promise<ProfileResult> {
  if (input.kind === "myself") return { ok: false, error: "Myself is added for you automatically." };
  const count = await db.query<{ n: number | string }>(
    `select count(*) as n from organiser_profiles where owner_user_id = $1 and not is_default`,
    [userId],
  );
  if (Number(count[0].n) >= MAX_CUSTOM_PROFILES) {
    return { ok: false, error: PROFILE_LIMIT_MESSAGE, code: "limit" };
  }
  const verifies = needsEmailVerification(input.kind);
  if (verifies && !(await isEmailVerifiedForUser(db, userId, input.email))) {
    return { ok: false, error: "Please verify this email first.", code: "email_unverified" };
  }
  const rows = await db.query<Row>(
    `insert into organiser_profiles
       (owner_user_id, kind, organiser_name, email, show_domain, hide_personal_part, default_address,
        default_phone, default_website, verified_at, last_verified_at, hide_email_from_public)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $10, $11)
     returning ${PROFILE_COLUMNS}`,
    [
      userId,
      input.kind,
      input.organiserName,
      input.email,
      verifies && input.showDomain,
      input.hidePersonalPart,
      input.defaultAddress,
      input.defaultPhone,
      input.defaultWebsite,
      verifies ? now : null,
      input.hideEmailFromPublic,
    ],
  );
  return { ok: true, profile: toProfile(rows[0]) };
}

export async function updateProfile(
  db: Db,
  userId: string,
  profileId: string,
  input: ProfileInput,
  now: Date = new Date(),
): Promise<ProfileResult> {
  const existing = await getOwnProfile(db, userId, profileId);
  if (!existing) return { ok: false, error: "We couldn't find that profile." };
  // Myself keeps the account email and its type.
  const email = existing.isDefault ? existing.email : input.email;
  const kind = existing.isDefault ? existing.kind : input.kind;
  if (kind === "myself" && !existing.isDefault) {
    return { ok: false, error: "Myself is added for you automatically." };
  }
  const verifies = needsEmailVerification(kind) && !existing.isDefault;
  const emailChanged = verifies && (email !== existing.email || !existing.verifiedAt);
  if (emailChanged && !(await isEmailVerifiedForUser(db, userId, email))) {
    return { ok: false, error: "Please verify this email first.", code: "email_unverified" };
  }
  const rows = await db.query<Row>(
    `update organiser_profiles set kind = $3, organiser_name = $4, email = $5, show_domain = $6,
       default_address = $7, default_phone = $8, default_website = $9, hide_personal_part = $12, hide_email_from_public = $14,
       verified_at = case when $10 then $11 when $13 then null else verified_at end,
       last_verified_at = case when $10 then $11 else last_verified_at end,
       updated_at = $11
     where owner_user_id = $1 and id = $2
     returning ${PROFILE_COLUMNS}`,
    [
      userId,
      profileId,
      kind,
      input.organiserName,
      email,
      input.showDomain,
      input.defaultAddress,
      input.defaultPhone,
      input.defaultWebsite,
      emailChanged,
      now,
      input.hidePersonalPart,
      !verifies && !existing.isDefault,
      input.hideEmailFromPublic,
    ],
  );
  return { ok: true, profile: toProfile(rows[0]) };
}

/**
 * Removes a custom profile ("I no longer work here" or owner delete).
 * Its activities go back to drafts so nothing is lost and nothing stays public.
 */
export async function removeProfile(
  db: Db,
  userId: string,
  profileId: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const existing = await getOwnProfile(db, userId, profileId);
  if (!existing) return { ok: false, error: "We couldn't find that profile." };
  if (existing.isDefault) return { ok: false, error: "Myself can't be removed." };
  await db.query(
    `update user_activities set published = false, organiser_profile_id = null
     where organiser_profile_id = $1`,
    [profileId],
  );
  await db.query(
    `update user_coupons set organiser_profile_id = null, paused_at = coalesce(paused_at, now())
     where organiser_profile_id = $1`,
    [profileId],
  );
  await db.query(`delete from organiser_profiles where id = $1 and owner_user_id = $2`, [profileId, userId]);
  return { ok: true };
}

/**
 * Records a successful verification: the profile is active again, the yearly
 * campaign state records it, and the hide job will leave it alone.
 */
export async function markProfileVerified(
  db: Db,
  profileId: string,
  now: Date = new Date(),
): Promise<void> {
  await db.query(
    `update organiser_profiles set verified_at = coalesce(verified_at, $2), last_verified_at = $2,
       status = 'active', hidden_at = null, copy_notice_queued_at = null, updated_at = $2
     where id = $1`,
    [profileId, now],
  );
  await db.query(
    `update verification_profile_state set verified_in_campaign_at = $2
     where profile_id = $1 and verified_in_campaign_at is null`,
    [profileId, now],
  );
}

/** Verifies a different email for a profile and then marks it verified. */
export async function changeProfileEmail(
  db: Db,
  userId: string,
  profileId: string,
  email: string,
  now: Date = new Date(),
): Promise<ProfileResult> {
  const existing = await getOwnProfile(db, userId, profileId);
  if (!existing || existing.isDefault) return { ok: false, error: "We couldn't find that profile." };
  const clean = normaliseEmail(email);
  if (!isValidEmail(clean)) return { ok: false, error: "Please enter a valid email address." };
  if (!(await isEmailVerifiedForUser(db, userId, clean))) {
    return { ok: false, error: "Please verify this email first.", code: "email_unverified" };
  }
  await db.query(
    `update organiser_profiles set email = $3, show_domain = $4, updated_at = $5
     where id = $1 and owner_user_id = $2`,
    [profileId, userId, clean, defaultShowDomain(clean), now],
  );
  await markProfileVerified(db, profileId, now);
  const updated = await getOwnProfile(db, userId, profileId);
  return { ok: true, profile: updated as OrganiserProfile };
}

export async function listHiddenProfiles(db: Db, userId: string): Promise<OrganiserProfile[]> {
  const rows = await db.query<Row>(
    `select ${PROFILE_COLUMNS} from organiser_profiles
     where owner_user_id = $1 and status = 'hidden' order by hidden_at, id`,
    [userId],
  );
  return rows.map(toProfile);
}
