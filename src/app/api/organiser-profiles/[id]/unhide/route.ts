import { NextResponse } from "next/server";
import { appDb } from "@/lib/app-db";
import { campaignDeps } from "@/lib/jobs-core";
import { changeProfileEmail, getOwnProfile, removeProfile } from "@/lib/organiser-profiles";
import { guardAccountWrite } from "@/lib/route-guard";
import { queueUnhideLink } from "@/lib/verification-campaign";

type Ctx = { params: Promise<{ id: string }> };

/**
 * The three buttons of the blocking "Please verify" dialog:
 * send_link, change_email (after the new address was confirmed with a code), remove.
 */
export async function POST(request: Request, { params }: Ctx) {
  const guard = await guardAccountWrite(request, "profile-unhide", 10);
  if ("response" in guard) return guard.response;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { action?: string; email?: string } | null;
  const profile = await getOwnProfile(appDb, guard.user.id, id);
  if (!profile) return NextResponse.json({ error: "We couldn't find that profile." }, { status: 404 });

  if (body?.action === "send_link") {
    await queueUnhideLink(
      appDb,
      campaignDeps(),
      {
        id: profile.id,
        organiserName: profile.organiserName,
        email: profile.email,
        ownerUserId: guard.user.id,
      },
      new Date(),
    );
    return NextResponse.json({ status: "sent" });
  }
  if (body?.action === "change_email") {
    const result = await changeProfileEmail(appDb, guard.user.id, id, body.email ?? "");
    if (!result.ok) {
      return NextResponse.json({ error: result.error, code: result.code }, { status: 400 });
    }
    return NextResponse.json({ profile: result.profile });
  }
  if (body?.action === "remove") {
    const result = await removeProfile(appDb, guard.user.id, id);
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}
