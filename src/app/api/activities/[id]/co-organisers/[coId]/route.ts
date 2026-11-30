import { NextResponse } from "next/server";
import { appDb } from "@/lib/app-db";
import { listCoOrganisers, removeCoOrganiser } from "@/lib/co-organisers";
import { guardAccountWrite } from "@/lib/route-guard";

type Ctx = { params: Promise<{ id: string; coId: string }> };

/** Withdraw an invitation or remove a co-organiser. Owner only. */
export async function DELETE(request: Request, { params }: Ctx) {
  const guard = await guardAccountWrite(request, "coorg-remove", 30);
  if ("response" in guard) return guard.response;
  const { id, coId } = await params;
  const removed = await removeCoOrganiser(appDb, id, guard.user.id, coId);
  if (!removed) return NextResponse.json({ error: "Not found." }, { status: 404 });
  return NextResponse.json({ coOrganisers: await listCoOrganisers(appDb, id) });
}
