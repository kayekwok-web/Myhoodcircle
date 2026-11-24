import { NextResponse } from "next/server";
import { authenticateUser, setSessionCookie } from "@/lib/auth";
import { requireCursorPerson } from "@/lib/cursor-viewer";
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

    const cursor = await requireCursorPerson(request);
    if (!cursor.ok) {
      return NextResponse.json({ error: cursor.error }, { status: 403 });
    }

    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };
    // Bind login to the Cursor-verified mailbox only.
    const email = cursor.person.email;
    if (body.email?.trim() && body.email.trim().toLowerCase() !== email) {
      return NextResponse.json(
        {
          error:
            "Account email must match the email on your signed-in Cursor account.",
        },
        { status: 403 },
      );
    }

    if (isRateLimited(emailRateKey("login", email), 8, 60_000)) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Try again in a minute." },
        { status: 429 },
      );
    }

    const user = await authenticateUser(email, body.password ?? "");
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
