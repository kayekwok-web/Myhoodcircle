import { NextResponse } from "next/server";
import {
  MAX_PASSWORD_BYTES,
  MIN_PASSWORD_LENGTH,
  changePassword,
  getSessionUser,
} from "@/lib/auth";
import { requireCursorEmailMatch } from "@/lib/cursor-viewer";
import { emailRateKey, isRateLimited } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
    }
    const match = await requireCursorEmailMatch(request, user.email);
    if (!match.ok) {
      return NextResponse.json({ error: match.error }, { status: 403 });
    }
    if (isRateLimited(emailRateKey("password-change", user.email), 5, 60_000)) {
      return NextResponse.json(
        { error: "Too many attempts. Try again in a minute." },
        { status: 429 },
      );
    }

    const body = (await request.json()) as {
      currentPassword?: string;
      newPassword?: string;
    };
    const current = body.currentPassword ?? "";
    const next = body.newPassword ?? "";

    if (!current) {
      return NextResponse.json({ error: "Enter your current password." }, { status: 400 });
    }
    if (next.length < MIN_PASSWORD_LENGTH) {
      return NextResponse.json(
        { error: `New password must be at least ${MIN_PASSWORD_LENGTH} characters.` },
        { status: 400 },
      );
    }
    if (Buffer.byteLength(next, "utf8") > MAX_PASSWORD_BYTES) {
      return NextResponse.json(
        { error: "New password is too long. Use 72 bytes or fewer." },
        { status: 400 },
      );
    }
    if (next === current) {
      return NextResponse.json(
        { error: "Choose a password different from the current one." },
        { status: 400 },
      );
    }

    const ok = await changePassword(user.id, current, next);
    if (!ok) {
      return NextResponse.json({ error: "Current password is incorrect." }, { status: 400 });
    }
    return NextResponse.json({ message: "Password changed." });
  } catch {
    return NextResponse.json({ error: "Could not change the password." }, { status: 500 });
  }
}
