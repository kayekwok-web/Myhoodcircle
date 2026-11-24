import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { sql } from "@/lib/db";

const SESSION_COOKIE = "mhc_session";
const SESSION_DAYS = 30;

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

function sessionSecret(): Uint8Array {
  const raw =
    process.env.MHC_SESSION_SECRET?.trim() ||
    "mhc-dev-session-secret-change-me";
  return new TextEncoder().encode(raw);
}

export function emailDomain(email: string): string {
  const at = email.trim().toLowerCase().lastIndexOf("@");
  if (at < 0) return "";
  return email.trim().toLowerCase().slice(at + 1);
}

/** Lightweight domain verification: work email domain becomes the org membership. */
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

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = createHash("sha256")
    .update(`${salt}:${password}`)
    .digest("hex");
  return `sha256$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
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
    orgVerified: row.org_verified,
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
  const role: UserRole = asOrganiser ? "organiser" : "user";
  const orgDomain = asOrganiser ? domain : null;
  const orgVerified = asOrganiser && Boolean(domain);
  const passwordHash = hashPassword(input.password);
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
  if (!row || !verifyPassword(password, row.password_hash)) return null;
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
    throw new Error("Only verified organisers can create activities.");
  }
  return user;
}
