import { NextResponse } from "next/server";
import {
  createUser,
  setSessionCookie,
  isLikelyWorkEmail,
  emailDomain,
} from "@/lib/auth";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
      displayName?: string;
      postcode?: string;
      asOrganiser?: boolean;
    };
    const email = body.email?.trim() ?? "";
    const password = body.password ?? "";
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
    if (body.asOrganiser && !isLikelyWorkEmail(email)) {
      return NextResponse.json(
        {
          error:
            "Organiser signup needs a work email domain (for example name@council.gov.uk).",
        },
        { status: 400 },
      );
    }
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
      error instanceof Error ? error.message : "Could not create account.";
    const status = /unique|duplicate/i.test(message) ? 409 : 400;
    return NextResponse.json(
      {
        error: /unique|duplicate/i.test(message)
          ? "An account with that email already exists."
          : message,
      },
      { status },
    );
  }
}
