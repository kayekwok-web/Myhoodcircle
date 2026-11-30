import { NextResponse } from "next/server";
import { appDb } from "@/lib/app-db";
import { AVATAR_MAX_BYTES } from "@/lib/avatar";
import { getOwnProfile } from "@/lib/organiser-profiles";
import { removeOrganiserLogo, saveOrganiserLogo } from "@/lib/profile";
import { guardAccountWrite } from "@/lib/route-guard";

export const dynamic = "force-dynamic";

const MAX_BODY = AVATAR_MAX_BYTES + 64 * 1024;
type Ctx = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: Ctx) {
  const guard = await guardAccountWrite(request, "logo-upload", 10);
  if ("response" in guard) return guard.response;
  const { id } = await params;
  const profile = await getOwnProfile(appDb, guard.user.id, id);
  if (!profile || profile.isDefault) {
    return NextResponse.json({ error: "We couldn't find that profile." }, { status: 404 });
  }
  const length = Number(request.headers.get("content-length") ?? "");
  if (!Number.isFinite(length) || length <= 0 || length > MAX_BODY) {
    return NextResponse.json({ error: "That image is too large. The limit is 2 MB." }, { status: 413 });
  }
  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 });
  }
  if (!(file instanceof File)) return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 });
  if (file.size > AVATAR_MAX_BYTES) {
    return NextResponse.json({ error: "That image is too large. The limit is 2 MB." }, { status: 413 });
  }
  const result = await saveOrganiserLogo(id, file.type, new Uint8Array(await file.arrayBuffer()));
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ logoUrl: result.url });
}

export async function DELETE(request: Request, { params }: Ctx) {
  const guard = await guardAccountWrite(request, "logo-remove", 10);
  if ("response" in guard) return guard.response;
  const { id } = await params;
  const profile = await getOwnProfile(appDb, guard.user.id, id);
  if (!profile || profile.isDefault) {
    return NextResponse.json({ error: "We couldn't find that profile." }, { status: 404 });
  }
  await removeOrganiserLogo(id);
  return NextResponse.json({ logoUrl: null });
}
