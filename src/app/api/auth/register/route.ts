import { NextResponse } from "next/server";
import {
  createUser,
  setSessionCookie,
  isLikelyWorkEmail,
  isAllowlistedOrganiserDomain,
  emailDomain,
} from "@/lib/auth";
import { requireCursorPerson } from "@/lib/cursor-viewer";
import {
  emailRateKey,
  isRateLimited,
  routeRateKey,
} from "@/lib/rate-limit";

const GENERIC_AUTH_ERROR = "Email or password is incorrect.";
const GENERIC_CREATE_ERROR = "Could not create account.";

export async function POST(request: Request) {
  try {
    if (isRateLimited(routeRateKey("register"), 40, 60_000)) {
      return NextResponse.json(
        { error: "Too many attempts. Try again in a minute." },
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
      displayName?: string;
      postcode?: string;
      asOrganiser?: boolean;
    };

    // Ignore client-supplied email — ownership is the Cursor-verified address only.
    const email = cursor.person.email;
    const password = body.password ?? "";

    if (isRateLimited(emailRateKey("register", email), 5, 60_000)) {
      return NextResponse.json(
        { error: "Too many attempts. Try again in a minute." },
        { status: 429 },
      );
    }

    if (!password) {
      return NextResponse.json(
        { error: "Password is required." },
        { status: 400 },
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters." },
        { status: 400 },
      );
    }

    // Client may ask for organiser, but only an allowlisted work domain succeeds.
    const wantsOrganiser = Boolean(body.asOrganiser);
    const domain = emailDomain(email);
    const asOrganiser =
      wantsOrganiser &&
      isLikelyWorkEmail(email) &&
      isAllowlistedOrganiserDomain(domain);

    if (wantsOrganiser && !asOrganiser) {
      return NextResponse.json(
        { error: "Could not create organiser account." },
        { status: 400 },
      );
    }

    try {
      const user = await createUser({
        email,
        password,
        displayName: body.displayName || cursor.person.name || undefined,
        postcode: body.postcode,
        asOrganiser,
      });
      await setSessionCookie(user);
      return NextResponse.json({
        user,
        message: user.orgVerified
          ? `Verified member of ${domain}`
          : "Account created",
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : GENERIC_CREATE_ERROR;
      if (/unique|duplicate/i.test(message)) {
        return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
      }
      return NextResponse.json(
        { error: message || GENERIC_CREATE_ERROR },
        { status: 400 },
      );
    }
  } catch {
    return NextResponse.json({ error: GENERIC_CREATE_ERROR }, { status: 500 });
  }
}
