import { NextResponse } from "next/server";
import { roleFor } from "@/lib/activity-service";
import { appDb } from "@/lib/app-db";
import { canDo, inviteCoOrganiser, listCoOrganisers } from "@/lib/co-organisers";
import { mailContext } from "@/lib/mail-context";
import { linkSecret } from "@/lib/mail-config";
import { guardAccountWrite } from "@/lib/route-guard";

type Ctx = { params: Promise<{ id: string }> };

const NO_STORE = { "cache-control": "private, no-store" };

/** Pending / Accepted list. Only the owner sees it. */
export async function GET(request: Request, { params }: Ctx) {
  const guard = await guardAccountWrite(request, "coorg-list", 60);
  if ("response" in guard) return guard.response;
  const { id } = await params;
  if (!canDo(await roleFor(id, guard.user.id), "invite")) {
    return NextResponse.json({ error: "Activity not found." }, { status: 404 });
  }
  return NextResponse.json({ coOrganisers: await listCoOrganisers(appDb, id) }, { headers: NO_STORE });
}

/** Invite by email. Owner only. */
export async function POST(request: Request, { params }: Ctx) {
  const guard = await guardAccountWrite(request, "coorg-invite", 20);
  if ("response" in guard) return guard.response;
  const { id } = await params;
  if (!canDo(await roleFor(id, guard.user.id), "invite")) {
    return NextResponse.json({ error: "Only the person who posted this can invite co-organisers." }, { status: 403 });
  }
  const body = (await request.json().catch(() => null)) as { email?: unknown } | null;
  const result = await inviteCoOrganiser(appDb, {
    activityId: id,
    ownerUserId: guard.user.id,
    inviterName: guard.user.displayName || guard.user.email.split("@")[0],
    email: typeof body?.email === "string" ? body.email : "",
    secret: linkSecret(),
    ctx: mailContext(),
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json(
    { coOrganisers: await listCoOrganisers(appDb, id), hasAccount: result.hasAccount },
    { status: 201 },
  );
}
