import { NextResponse } from "next/server";
import { appDb } from "@/lib/app-db";
import { getSessionUser } from "@/lib/auth";
import { requireCursorEmailMatch } from "@/lib/cursor-viewer";
import { safeHttpUrl } from "@/lib/links";
import { createProfile, ensureMyselfProfile, listProfiles } from "@/lib/organiser-profiles";
import { MAX_CUSTOM_PROFILES, parseProfileInput } from "@/lib/organiser-types";
import { guardAccountWrite } from "@/lib/route-guard";

const NO_STORE = { "cache-control": "private, no-store" };

/** The signed-in user's organiser profiles. Hidden ones are flagged so the app can ask to verify them. */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ signedIn: false, profiles: [] }, { headers: NO_STORE });
  const match = await requireCursorEmailMatch(request, user.email);
  if (!match.ok) return NextResponse.json({ error: match.error }, { status: 403 });
  await ensureMyselfProfile(appDb, user);
  const profiles = await listProfiles(appDb, user.id);
  return NextResponse.json(
    {
      signedIn: true,
      profiles,
      hidden: profiles.filter((p) => p.status === "hidden"),
      limit: MAX_CUSTOM_PROFILES,
    },
    { headers: NO_STORE },
  );
}

export async function POST(request: Request) {
  const guard = await guardAccountWrite(request, "profile-create", 20);
  if ("response" in guard) return guard.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const parsed = parseProfileInput(body ?? {}, safeHttpUrl);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const result = await createProfile(appDb, guard.user.id, parsed.value);
  if (!result.ok) {
    return NextResponse.json({ error: result.error, code: result.code }, { status: 400 });
  }
  return NextResponse.json({ profile: result.profile }, { status: 201 });
}
