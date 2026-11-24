import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { sql } from "@/lib/db";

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
  const [algo, salt, hash] = stored.split("$");
  if (algo !== "sha256" || !salt || !hash) return false;
  const next = createHash("sha256")
    .update(`${salt}:${password}`)
    .digest("hex");
  try {
    return timingSafeEqual(Buffer.from(hash, "hex"), Buffer.from(next, "hex"));
  } catch {
    return false;
  }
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
  asOrganiser?: boolean;
}): Promise<SessionUser> {
  const email = input.email.trim().toLowerCase();
  const domain = emailDomain(email);
  const asOrganiser = Boolean(input.asOrganiser);
  if (asOrganiser && !isLikelyWorkEmail(email)) {
    throw new Error(
      "Organiser accounts need a work email (not Gmail/Yahoo/etc.).",
    );
  }
  if (asOrganiser && !isAllowlistedOrganiserDomain(domain)) {
    throw new Error(
      "That email domain is not enabled for organisers. Ask the MHC admin to add it.",
    );
  }
  const role: UserRole = asOrganiser ? "organiser" : "user";
  const orgDomain = asOrganiser ? domain : null;
  const orgVerified = asOrganiser && isAllowlistedOrganiserDomain(domain);
  const passwordHash = await hashPassword(input.password);
  const rows = await sql<UserRow>(
    `insert into users (email, password_hash, display_name, postcode, role, org_domain, org_verified)
     values ($1, $2, $3, $4, $5, $6, $7)
     returning id, email, password_hash, display_name, postcode, role, org_domain, org_verified`,
    [
      email,
      passwordHash,
      input.displayName?.trim() || email.split("@")[0],
      input.postcode?.trim() || null,
      role,
      orgDomain,
      orgVerified,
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

export async function requireOrganiser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new Error("Please sign in first.");
  if (user.role !== "organiser" || !user.orgVerified) {
    throw new Error(
      "Only organisers from an approved work-email domain can create activities.",
    );
  }
  return user;
}
