import { NextResponse } from "next/server";
import {
  MAX_PASSWORD_BYTES,
  MIN_PASSWORD_LENGTH,
  createUser,
  setSessionCookie,
} from "@/lib/auth";
import {
  emailRateKey,
  isRateLimited,
  routeRateKey,
} from "@/lib/rate-limit";

const GENERIC_AUTH_ERROR = "Email or password is incorrect.";
const GENERIC_CREATE_ERROR = "Could not create account.";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_EMAIL_LENGTH = 254;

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
    };
    const email = (body.email ?? "").trim().toLowerCase();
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
    if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
      return NextResponse.json(
        { error: "Enter a valid email address." },
        { status: 400 },
      );
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      return NextResponse.json(
        { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` },
        { status: 400 },
      );
    }
    if (Buffer.byteLength(password, "utf8") > MAX_PASSWORD_BYTES) {
      return NextResponse.json(
        { error: "Password is too long." },
        { status: 400 },
      );
    }

    try {
      const user = await createUser({
        email,
        password,
        displayName: body.displayName,
        postcode: body.postcode,
      });
      await setSessionCookie(user);
      return NextResponse.json({
        user,
        message: "Account created.",
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : GENERIC_CREATE_ERROR;
      if (/unique|duplicate/i.test(message)) {
        return NextResponse.json({ error: GENERIC_AUTH_ERROR }, { status: 401 });
      }
      return NextResponse.json(
        { error: GENERIC_CREATE_ERROR },
        { status: 400 },
      );
    }
  } catch {
    return NextResponse.json({ error: GENERIC_CREATE_ERROR }, { status: 500 });
  }
}
