import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  GOOGLE_STATE_COOKIE,
  googleAuthorizeUrl,
  googleClientId,
  googleClientSecret,
  googleRedirectUri,
  newOAuthState,
} from "@/lib/google-oauth";
import { isRateLimited, routeRateKey } from "@/lib/rate-limit";

export async function GET(request: Request) {
  if (isRateLimited(routeRateKey("google-start"), 60, 60_000)) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Try again in a minute." },
      { status: 429 },
    );
  }

  const clientId = googleClientId();
  if (!clientId || !googleClientSecret()) {
    return NextResponse.redirect(new URL("/account?google=unconfigured", request.url));
  }

  const state = newOAuthState();
  const jar = await cookies();
  jar.set(GOOGLE_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 10 * 60,
  });

  return NextResponse.redirect(
    googleAuthorizeUrl({
      clientId,
      redirectUri: googleRedirectUri(request),
      state,
    }),
  );
}
