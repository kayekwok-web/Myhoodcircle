import { NextResponse } from "next/server";
import { cancelAndNotify, roleFor } from "@/lib/activity-service";
import { canDo } from "@/lib/co-organisers";
import { guardAccountWrite } from "@/lib/route-guard";

type Ctx = { params: Promise<{ id: string }> };

/** Cancel the whole activity. Owner or accepted co-organiser; every saver is told. */
export async function POST(request: Request, { params }: Ctx) {
  const guard = await guardAccountWrite(request, "activity-cancel", 10);
  if ("response" in guard) return guard.response;
  const { id } = await params;
  const role = await roleFor(id, guard.user.id);
  if (!canDo(role, "cancel")) {
    return NextResponse.json({ error: "Activity not found." }, { status: 404 });
  }
  const result = await cancelAndNotify(id, guard.user);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ ok: true, notified: result.notified });
}
