import { NextResponse } from "next/server";
import { appDb } from "@/lib/app-db";
import { safeHttpUrl } from "@/lib/links";
import { removeProfile, updateProfile } from "@/lib/organiser-profiles";
import { parseProfileInput } from "@/lib/organiser-types";
import { guardAccountWrite } from "@/lib/route-guard";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  const guard = await guardAccountWrite(request, "profile-edit", 30);
  if ("response" in guard) return guard.response;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const parsed = parseProfileInput(body ?? {}, safeHttpUrl);
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const result = await updateProfile(appDb, guard.user.id, id, parsed.value);
  if (!result.ok) {
    return NextResponse.json({ error: result.error, code: result.code }, { status: 400 });
  }
  return NextResponse.json({ profile: result.profile });
}

export async function DELETE(request: Request, { params }: Ctx) {
  const guard = await guardAccountWrite(request, "profile-delete", 10);
  if ("response" in guard) return guard.response;
  const { id } = await params;
  const result = await removeProfile(appDb, guard.user.id, id);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ ok: true });
}
