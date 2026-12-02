import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { setSessionCookie, signInGoogleAccount } from "@/lib/auth";
import {
  GOOGLE_STATE_COOKIE,
  exchangeGoogleCode,
  googleClientId,
  googleClientSecret,
  googleRedirectUri,
  oauthStateMatches,
  verifyGoogleIdToken,
} from "@/lib/google-oauth";
import { isRateLimited, routeRateKey } from "@/lib/rate-limit";

function fail(request: Request, reason: string) {
  const url = new URL("/account", request.url);
  url.searchParams.set("google", reason);
  return NextResponse.redirect(url);
}

export async function GET(request: Request) {
  const jar = await cookies();
  const expectedState = jar.get(GOOGLE_STATE_COOKIE)?.value;
  jar.delete(GOOGLE_STATE_COOKIE);

  if (isRateLimited(routeRateKey("google-callback"), 60, 60_000)) {
    return fail(request, "failed");
  }

  const url = new URL(request.url);
  if (url.searchParams.get("error")) return fail(request, "denied");

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  if (!oauthStateMatches(expectedState, state) || !code) return fail(request, "state");

  const clientId = googleClientId();
  const clientSecret = googleClientSecret();
  if (!clientId || !clientSecret) return fail(request, "unconfigured");

  try {
    const idToken = await exchangeGoogleCode({
      code,
      redirectUri: googleRedirectUri(request),
      clientId,
      clientSecret,
    });
    const account = await verifyGoogleIdToken(idToken, clientId);
    if (!account) return fail(request, "unverified");
    const user = await signInGoogleAccount(account);
    await setSessionCookie(user);
    return NextResponse.redirect(new URL("/activities/new", request.url));
  } catch {
    return fail(request, "failed");
  }
}
