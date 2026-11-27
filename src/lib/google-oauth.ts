import { randomBytes, timingSafeEqual } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";

/** Path registered with Google. Do not change it without updating the Cloud Console client. */
export const GOOGLE_CALLBACK_PATH = "/api/auth/callback/google";

export const GOOGLE_STATE_COOKIE = "mhc_google_state";

const GOOGLE_JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));

export function googleClientId(): string {
  return process.env.GOOGLE_CLIENT_ID?.trim() ?? "";
}

export function googleClientSecret(): string {
  return process.env.GOOGLE_CLIENT_SECRET?.trim() ?? "";
}

/** Full redirect URI sent to Google. Set GOOGLE_REDIRECT_URI in production so it matches the Console exactly. */
export function googleRedirectUri(request: Request): string {
  const configured = process.env.GOOGLE_REDIRECT_URI?.trim();
  if (configured) return configured;
  return `${new URL(request.url).origin}${GOOGLE_CALLBACK_PATH}`;
}

export function newOAuthState(): string {
  return randomBytes(32).toString("base64url");
}

export function oauthStateMatches(expected: string | undefined, received: string | null): boolean {
  if (!expected || !received) return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(received);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function googleAuthorizeUrl(input: {
  clientId: string;
  redirectUri: string;
  state: string;
}): string {
  const params = new URLSearchParams({
    client_id: input.clientId,
    redirect_uri: input.redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state: input.state,
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export type GoogleAccount = { email: string; name: string };

/** Accept only a verified email from a Google ID token payload. */
export function googleAccountFromClaims(
  claims: Record<string, unknown>,
): GoogleAccount | null {
  const email = typeof claims.email === "string" ? claims.email.trim().toLowerCase() : "";
  const verified = claims.email_verified === true || claims.email_verified === "true";
  if (!email.includes("@") || !verified) return null;
  const name = typeof claims.name === "string" ? claims.name : "";
  return { email, name };
}

export async function exchangeGoogleCode(input: {
  code: string;
  redirectUri: string;
  clientId: string;
  clientSecret: string;
}): Promise<string> {
  const body = new URLSearchParams({
    code: input.code,
    client_id: input.clientId,
    client_secret: input.clientSecret,
    redirect_uri: input.redirectUri,
    grant_type: "authorization_code",
  });
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body,
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Google did not accept the sign-in.");
  const data = (await res.json().catch(() => ({}))) as { id_token?: unknown };
  if (typeof data.id_token !== "string" || !data.id_token) {
    throw new Error("Google did not return an identity.");
  }
  return data.id_token;
}

export async function verifyGoogleIdToken(
  idToken: string,
  clientId: string,
): Promise<GoogleAccount | null> {
  const { payload } = await jwtVerify(idToken, GOOGLE_JWKS, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: clientId,
  });
  return googleAccountFromClaims(payload as Record<string, unknown>);
}
