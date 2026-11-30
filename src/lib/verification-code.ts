import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const CODE_LENGTH = 6;
export const CODE_TTL_MS = 15 * 60 * 1000;
export const MAX_CODE_ATTEMPTS = 5;
/** Minimum gap between two codes for the same address. */
export const RESEND_COOLDOWN_MS = 30 * 1000;
/** Codes one account may request per address per hour. */
export const MAX_CODES_PER_HOUR = 5;
/** Codes one account may request across all addresses per hour. */
export const MAX_CODES_PER_USER_PER_HOUR = 20;

export function generateCode(): string {
  return String(randomInt(0, 10 ** CODE_LENGTH)).padStart(CODE_LENGTH, "0");
}

export function hashCode(code: string, userId: string, email: string, secret: string): string {
  return createHmac("sha256", secret).update(`${userId}\n${email}\n${code}`).digest("hex");
}

export function codesMatch(expectedHash: string, given: string): boolean {
  const a = Buffer.from(expectedHash);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

export type IssueDecision =
  | { ok: true }
  | { ok: false; reason: "too_soon"; retryAfterSeconds: number }
  | { ok: false; reason: "rate_limited" };

/** Resend rules, given when previous codes were created. */
export function canIssueCode(
  now: Date,
  sameEmailCreatedAt: Date[],
  sameUserCount: number,
): IssueDecision {
  const last = sameEmailCreatedAt.reduce<number>((max, d) => Math.max(max, d.getTime()), 0);
  if (last > 0 && now.getTime() - last < RESEND_COOLDOWN_MS) {
    return {
      ok: false,
      reason: "too_soon",
      retryAfterSeconds: Math.ceil((RESEND_COOLDOWN_MS - (now.getTime() - last)) / 1000),
    };
  }
  const hourAgo = now.getTime() - 60 * 60 * 1000;
  const recent = sameEmailCreatedAt.filter((d) => d.getTime() > hourAgo).length;
  if (recent >= MAX_CODES_PER_HOUR || sameUserCount >= MAX_CODES_PER_USER_PER_HOUR) {
    return { ok: false, reason: "rate_limited" };
  }
  return { ok: true };
}
