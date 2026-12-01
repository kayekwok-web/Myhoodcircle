import { NextResponse } from "next/server";
import { authenticateUser, setSessionCookie } from "@/lib/auth";
import {
  emailRateKey,
  isRateLimited,
  routeRateKey,
} from "@/lib/rate-limit";

const GENERIC_AUTH_ERROR = "Email or password is incorrect.";

export async function POST(request: Request) {
  try {
    if (isRateLimited(routeRateKey("login"), 60, 60_000)) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Try again in a minute." },
        { status: 429 },
      );
    }

    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };
    const email = (body.email ?? "").trim().toLowerCase();

    if (isRateLimited(emailRateKey("login", email), 8, 60_000)) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Try again in a minute." },
        { status: 429 },
      );
    }

    if (!email || !body.password) {
      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
    }

    const user = await authenticateUser(email, body.password);
    if (!user) {
      return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
    }
    await setSessionCookie(user);
    return NextResponse.json({ user });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not sign in.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
