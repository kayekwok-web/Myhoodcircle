import { createHash, timingSafeEqual } from "node:crypto";

/** Header an internal tester sends to prove they know MHC_TESTER_SECRET. */
export const TESTER_HEADER = "x-mhc-tester";

const MIN_SECRET_LENGTH = 24;

type Env = Record<string, string | undefined>;

/** The tester secret, or null when unset or too short to be safe. */
export function configuredTesterSecret(env: Env = process.env): string | null {
  const secret = env.MHC_TESTER_SECRET?.trim() ?? "";
  return secret.length >= MIN_SECRET_LENGTH ? secret : null;
}

/** Compares digests, so timing doesn't reveal how much of a guess matched. */
export function constantTimeEqual(a: string, b: string): boolean {
  const left = createHash("sha256").update(a).digest();
  const right = createHash("sha256").update(b).digest();
  return timingSafeEqual(left, right);
}

export function testerTokenMatches(
  presented: string | null | undefined,
  env: Env = process.env,
): boolean {
  const secret = configuredTesterSecret(env);
  if (!secret || !presented) return false;
  return constantTimeEqual(presented.trim(), secret);
}

/**
 * Whether the locally simulated Cursor viewer may act as a person. Never on a
 * hosted app. In production only with a matching tester secret; the secret
 * being unset means "off". Plain `next dev` keeps working without it.
 */
export function simulatedViewerAllowed(
  presentedToken: string | null | undefined,
  env: Env = process.env,
): boolean {
  if (env.CURSOR_APP_ID || env.VERCEL) return false;
  if (env.NODE_ENV !== "production") return true;
  return testerTokenMatches(presentedToken, env);
}

export function testerEmails(env: Env = process.env): Set<string> {
  return new Set(
    (env.MHC_TESTER_EMAILS ?? "")
      .split(",")
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  );
}

/** Deny by default: needs the secret, a matching token, and an allowlisted email. */
export function testerAccessGranted(input: {
  token: string | null | undefined;
  email: string | null | undefined;
  env?: Env;
}): boolean {
  const env = input.env ?? process.env;
  if (!testerTokenMatches(input.token, env)) return false;
  const email = input.email?.trim().toLowerCase();
  return Boolean(email) && testerEmails(env).has(email as string);
}
