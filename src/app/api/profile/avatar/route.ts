import { NextResponse } from "next/server";
import { AVATAR_MAX_BYTES } from "@/lib/avatar";
import { removeAvatar, saveAvatar } from "@/lib/profile";
import { guardAccountWrite } from "@/lib/route-guard";

export const dynamic = "force-dynamic";

const MAX_BODY = AVATAR_MAX_BYTES + 64 * 1024;

export async function POST(request: Request) {
  try {
    const guard = await guardAccountWrite(request, "avatar-upload", 10);
    if ("response" in guard) return guard.response;

    const length = Number(request.headers.get("content-length") ?? "");
    if (!Number.isFinite(length) || length <= 0 || length > MAX_BODY) {
      return NextResponse.json(
        { error: "That image is too large. The limit is 2 MB." },
        { status: 413 },
      );
    }
    let file: FormDataEntryValue | null;
    try {
      file = (await request.formData()).get("file");
    } catch {
      return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 });
    }
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 });
    }
    if (file.size > AVATAR_MAX_BYTES) {
      return NextResponse.json(
        { error: "That image is too large. The limit is 2 MB." },
        { status: 413 },
      );
    }
    const result = await saveAvatar(
      guard.user.id,
      file.type,
      new Uint8Array(await file.arrayBuffer()),
    );
    if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
    return NextResponse.json({ avatarUrl: result.url, message: "Photo updated." });
  } catch {
    return NextResponse.json({ error: "Could not upload the photo." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const guard = await guardAccountWrite(request, "avatar-remove", 10);
    if ("response" in guard) return guard.response;
    await removeAvatar(guard.user.id);
    return NextResponse.json({ avatarUrl: null, message: "Photo removed." });
  } catch {
    return NextResponse.json({ error: "Could not remove the photo." }, { status: 500 });
  }
}
