import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { SUPPORTED_LANGUAGES, parseProfileBody } from "@/lib/profile-input";
import { getProfile, updateProfile } from "@/lib/profile";
import { guardAccountWrite } from "@/lib/route-guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in first." }, { status: 401 });
  }
  const profile = await getProfile(user.id);
  if (!profile) return NextResponse.json({ error: "Account not found." }, { status: 404 });
  return NextResponse.json({ profile, languages: SUPPORTED_LANGUAGES });
}

export async function PATCH(request: Request) {
  try {
    const guard = await guardAccountWrite(request, "profile-update", 20);
    if ("response" in guard) return guard.response;
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Invalid profile details." }, { status: 400 });
    }
    const parsed = parseProfileBody(body);
    if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
    await updateProfile(guard.user.id, parsed.value);
    const profile = await getProfile(guard.user.id);
    return NextResponse.json({ profile, message: "Profile saved." });
  } catch {
    return NextResponse.json({ error: "Could not save your profile." }, { status: 500 });
  }
}
