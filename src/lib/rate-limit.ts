import { createHash } from "node:crypto";

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

/** Simple in-memory rate limit (per process). Returns true when over the limit. */
export function isRateLimited(
  key: string,
  limit: number,
  windowMs: number,
): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return false;
  }
  bucket.count += 1;
  return bucket.count > limit;
}

/** Stable key from email — not client IP headers (those can be spoofed). */
export function emailRateKey(suffix: string, email: string): string {
  const normalized = email.trim().toLowerCase() || "unknown";
  const digest = createHash("sha256").update(normalized).digest("hex").slice(0, 24);
  return `${suffix}:email:${digest}`;
}

/** Coarse global bucket for a route (ignores forged forwarding headers). */
export function routeRateKey(suffix: string): string {
  return `${suffix}:global`;
}
