import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { sql } from "@/lib/db";
import { MAX_DISPLAY_NAME, cleanName } from "@/lib/profile-input";

const SESSION_COOKIE = "mhc_session";
const SESSION_DAYS = 30;
const BCRYPT_ROUNDS = 12;

export type UserRole = "user" | "organiser";

export interface SessionUser {
  id: string;
  email: string;
  displayName: string;
  postcode: string | null;
  role: UserRole;
  orgDomain: string | null;
  orgVerified: boolean;
}

type UserRow = {
  id: string;
  email: string;
  password_hash: string;
  display_name: string;
  postcode: string | null;
  role: UserRole;
  org_domain: string | null;
  org_verified: boolean;
};

type GlobalAuth = typeof globalThis & {
  __mhcEphemeralSessionSecret?: Uint8Array;
};

function sessionSecret(): Uint8Array {
  const fromEnv = process.env.MHC_SESSION_SECRET?.trim();
  if (fromEnv) {
    return new TextEncoder().encode(fromEnv);
  }

  // Never ship a fixed fallback secret in source. Hosted apps must set
  // MHC_SESSION_SECRET; local runs without DATABASE_URL use a process-local key.
  if (process.env.NODE_ENV === "production" || process.env.DATABASE_URL) {
    throw new Error(
      "MHC_SESSION_SECRET must be set for signed-in sessions.",
    );
  }

  const g = globalThis as GlobalAuth;
  g.__mhcEphemeralSessionSecret ??= randomBytes(32);
  return g.__mhcEphemeralSessionSecret;
}

export function emailDomain(email: string): string {
  const at = email.trim().toLowerCase().lastIndexOf("@");
  if (at < 0) return "";
  return email.trim().toLowerCase().slice(at + 1);
}

/** Reject common consumer mail hosts for organiser signup. */
export function isLikelyWorkEmail(email: string): boolean {
  const domain = emailDomain(email);
  if (!domain || !domain.includes(".")) return false;
  const consumer = new Set([
    "gmail.com",
    "googlemail.com",
    "yahoo.com",
    "yahoo.co.uk",
    "hotmail.com",
    "outlook.com",
    "live.com",
    "icloud.com",
    "me.com",
    "aol.com",
    "proton.me",
    "protonmail.com",
    "mail.com",
  ]);
  return !consumer.has(domain);
}

/**
 * Admin-trusted organiser domains (comma-separated env).
 * Organiser "verified" status is only granted for these domains — never via
 * a client-visible code or self-assertion alone.
 */
export function organiserAllowlist(): Set<string> {
  const raw = process.env.MHC_ORGANISER_DOMAINS?.trim() ?? "";
  if (!raw) return new Set();
  return new Set(
    raw
      .split(",")
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean),
  );
}

export function isAllowlistedOrganiserDomain(domain: string): boolean {
  return organiserAllowlist().has(domain.trim().toLowerCase());
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  if (stored.startsWith("$2a$") || stored.startsWith("$2b$")) {
    return bcrypt.compare(password, stored);
  }
  return false;
}

function rowToUser(row: UserRow): SessionUser {
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    postcode: row.postcode,
    role: row.role,
    orgDomain: row.org_domain,
    orgVerified: Boolean(row.org_verified),
  };
}

export async function createUser(input: {
  email: string;
  password: string;
  displayName?: string;
  postcode?: string;
}): Promise<SessionUser> {
  const email = input.email.trim().toLowerCase();
  // Anyone with an MHC account can post activities. Poster identity
  // (personal vs business) is chosen per event, not at signup.
  const passwordHash = await hashPassword(input.password);
  const rows = await sql<UserRow>(
    `insert into users (email, password_hash, display_name, postcode, role, org_domain, org_verified)
     values ($1, $2, $3, $4, $5, $6, $7)
     returning id, email, password_hash, display_name, postcode, role, org_domain, org_verified`,
    [
      email,
      passwordHash,
      cleanName(input.displayName ?? "").slice(0, MAX_DISPLAY_NAME) ||
      email.split("@")[0],
      input.postcode?.trim() || null,
      "user",
      null,
      false,
    ],
  );
  return rowToUser(rows[0]);
}

export async function authenticateUser(
  email: string,
  password: string,
): Promise<SessionUser | null> {
  const rows = await sql<UserRow>(
    `select id, email, password_hash, display_name, postcode, role, org_domain, org_verified
     from users where email = $1 limit 1`,
    [email.trim().toLowerCase()],
  );
  const row = rows[0];
  if (!row || !(await verifyPassword(password, row.password_hash))) return null;
  return rowToUser(row);
}

export async function findUserByEmail(email: string): Promise<SessionUser | null> {
  const rows = await sql<UserRow>(
    `select id, email, password_hash, display_name, postcode, role, org_domain, org_verified
     from users where email = $1 limit 1`,
    [email.trim().toLowerCase()],
  );
  return rows[0] ? rowToUser(rows[0]) : null;
}

/** Sign in a Google-verified mailbox. Creates the account when it is new. */
export async function signInGoogleAccount(input: {
  email: string;
  name: string;
}): Promise<SessionUser> {
  const existing = await findUserByEmail(input.email);
  if (existing) return existing;
  try {
    return await createUser({
      email: input.email,
      password: randomBytes(32).toString("base64url"),
      displayName: input.name,
    });
  } catch (error) {
    const again = await findUserByEmail(input.email);
    if (again) return again;
    throw error;
  }
}

export const MIN_PASSWORD_LENGTH = 8;
/** bcrypt ignores everything past 72 bytes, so longer passwords would be silently truncated. */
export const MAX_PASSWORD_BYTES = 72;

/** Sets a new password if the current one is correct. False when it isn't. */
export async function changePassword(
  userId: string,
  currentPassword: string,
  newPassword: string,
): Promise<boolean> {
  const rows = await sql<{ password_hash: string }>(
    `select password_hash from users where id = $1 limit 1`,
    [userId],
  );
  const row = rows[0];
  if (!row || !(await verifyPassword(currentPassword, row.password_hash))) {
    return false;
  }
  await sql(`update users set password_hash = $1 where id = $2`, [
    await hashPassword(newPassword),
    userId,
  ]);
  return true;
}

export async function setSessionCookie(user: SessionUser): Promise<void> {
  const token = await new SignJWT({
    sub: user.id,
    email: user.email,
    role: user.role,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(sessionSecret());

  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, sessionSecret());
    const id = String(payload.sub ?? "");
    if (!id) return null;
    const rows = await sql<UserRow>(
      `select id, email, password_hash, display_name, postcode, role, org_domain, org_verified
       from users where id = $1 limit 1`,
      [id],
    );
    return rows[0] ? rowToUser(rows[0]) : null;
  } catch {
    return null;
  }
}

export async function requireSignedInUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new Error("Please sign in first.");
  return user;
}

/** @deprecated Prefer requireSignedInUser — posting is open to every account. */
export async function requireOrganiser(): Promise<SessionUser> {
  return requireSignedInUser();
}
