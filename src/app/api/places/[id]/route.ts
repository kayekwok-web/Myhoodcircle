import { NextResponse } from "next/server";
import { deleteOwnPlace, updateOwnPlace } from "@/lib/places";
import { guardAccountWrite } from "@/lib/route-guard";

type Ctx = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, { params }: Ctx) {
  const guard = await guardAccountWrite(request, "place-edit", 30);
  if ("response" in guard) return guard.response;
  const { id } = await params;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  const text = (value: unknown) => (typeof value === "string" ? value : "");
  const saved = await updateOwnPlace(guard.user.id, id, {
    label: text(body.label),
    address: text(body.address),
    postcode: text(body.postcode),
  });
  if (!saved.ok) return NextResponse.json({ error: saved.error }, { status: 400 });
  return NextResponse.json({ place: saved.place });
}

export async function DELETE(request: Request, { params }: Ctx) {
  const guard = await guardAccountWrite(request, "place-delete", 20);
  if ("response" in guard) return guard.response;
  const { id } = await params;
  const result = await deleteOwnPlace(guard.user.id, id);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ ok: true });
}
