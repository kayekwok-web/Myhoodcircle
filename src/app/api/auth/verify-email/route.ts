import { NextResponse } from "next/server";
import {
  setSessionCookie,
  verifyEmailToken,
} from "@/lib/auth";
import { clientKey, isRateLimited } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    if (isRateLimited(clientKey(request, "verify-email"), 20, 60_000)) {
      return NextResponse.json(
        { error: "Too many attempts. Try again in a minute." },
        { status: 429 },
      );
    }
    const body = (await request.json()) as {
      email?: string;
      token?: string;
    };
    const email = body.email?.trim() ?? "";
    const token = body.token?.trim() ?? "";
    if (!email || !token) {
      return NextResponse.json(
        { error: "Email and verification code are required." },
        { status: 400 },
      );
    }
    const user = await verifyEmailToken(email, token);
    if (!user) {
      return NextResponse.json(
        { error: "Invalid or expired verification code." },
        { status: 400 },
      );
    }
    await setSessionCookie(user);
    return NextResponse.json({
      user,
      message: user.orgVerified
        ? `Email confirmed — verified member of ${user.orgDomain}`
        : "Email confirmed.",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not verify email.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
