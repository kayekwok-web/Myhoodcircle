import { NextResponse } from "next/server";
import {
  createUser,
  setSessionCookie,
  isLikelyWorkEmail,
  emailDomain,
} from "@/lib/auth";
import { requireCursorEmailMatch } from "@/lib/cursor-viewer";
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

    const body = (await request.json()) as {
      email?: string;
      password?: string;
      displayName?: string;
      postcode?: string;
      asOrganiser?: boolean;
    };
    const email = body.email?.trim() ?? "";
    const password = body.password ?? "";

    if (isRateLimited(emailRateKey("register", email), 5, 60_000)) {
      return NextResponse.json(
        { error: "Too many attempts. Try again in a minute." },
        { status: 429 },
      );
    }

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 },
      );
    }
    if (password.length < 8) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters." },
        { status: 400 },
      );
    }
    if (body.asOrganiser) {
      if (!isLikelyWorkEmail(email)) {
        return NextResponse.json(
          {
            error:
              "Organiser signup needs a work email domain (for example name@council.gov.uk).",
          },
          { status: 400 },
        );
      }
      const match = await requireCursorEmailMatch(request, email);
      if (!match.ok) {
        return NextResponse.json({ error: match.error }, { status: 403 });
      }
    }

    try {
      const user = await createUser({
        email,
        password,
        displayName: body.displayName,
        postcode: body.postcode,
        asOrganiser: body.asOrganiser,
      });
      await setSessionCookie(user);
      return NextResponse.json({
        user,
        message: user.orgVerified
          ? `Verified member of ${emailDomain(email)}`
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
