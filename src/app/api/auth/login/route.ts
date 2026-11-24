import { NextResponse } from "next/server";
import { authenticateUser, setSessionCookie } from "@/lib/auth";
import { clientKey, isRateLimited } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    if (isRateLimited(clientKey(request, "login"), 10, 60_000)) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Try again in a minute." },
        { status: 429 },
      );
    }
    const body = (await request.json()) as {
      email?: string;
      password?: string;
    };
    const user = await authenticateUser(body.email ?? "", body.password ?? "");
    if (!user) {
      return NextResponse.json(
        { error: "Email or password is incorrect." },
        { status: 401 },
      );
    }
    await setSessionCookie(user);
    return NextResponse.json({ user });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not sign in.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
