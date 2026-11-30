import { createHmac, timingSafeEqual } from "node:crypto";

/** Stateless, HMAC-signed tokens for email links (verify, invite, unsubscribe). */

export type TokenPayload = {
  /** What the token is for, e.g. "yearly", "unhide", "invite", "unsub". */
  p: string;
  /** Subject id (profile id, co-organiser row id or email). */
  s: string;
  /** Optional extra value (campaign id). */
  c?: string;
  /** Expiry as epoch milliseconds; omitted for tokens that never expire. */
  e?: number;
};

function signature(body: string, secret: string): string {
  return createHmac("sha256", secret).update(body).digest("base64url");
}

export function signToken(payload: TokenPayload, secret: string): string {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${signature(body, secret)}`;
}

export function verifyToken(
  token: string,
  secret: string,
  now: Date = new Date(),
): TokenPayload | null {
  const [body, given, extra] = token.split(".");
  if (!body || !given || extra !== undefined) return null;
  const expected = Buffer.from(signature(body, secret));
  const actual = Buffer.from(given);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as TokenPayload;
    if (typeof payload.p !== "string" || typeof payload.s !== "string") return null;
    if (payload.e !== undefined && now.getTime() > payload.e) return null;
    return payload;
  } catch {
    return null;
  }
}
