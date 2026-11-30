import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { requireCursorEmailMatch } from "@/lib/cursor-viewer";
import { listOwnPlaces, savePlace } from "@/lib/places";
import { guardAccountWrite } from "@/lib/route-guard";

const NO_STORE = { "cache-control": "private, no-store" };

/** The signed-in person's own saved pins. Shared public places are not included. */
export async function GET(request: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ signedIn: false, places: [] }, { headers: NO_STORE });
  const match = await requireCursorEmailMatch(request, user.email);
  if (!match.ok) return NextResponse.json({ error: match.error }, { status: 403 });
  return NextResponse.json(
    { signedIn: true, places: await listOwnPlaces(user.id) },
    { headers: NO_STORE },
  );
}

/**
 * Stores a place the organiser picked (from an outside search or dropped on the map) so it
 * is found in our own database next time. Only the signed-in organiser's own saved places
 * are private; everything else is shared, and repeats return the existing record.
 */
export async function POST(request: Request) {
  const guard = await guardAccountWrite(request, "places-save", 30);
  if ("response" in guard) return guard.response;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return NextResponse.json({ error: "Invalid request." }, { status: 400 });

  const text = (v: unknown) => (typeof v === "string" ? v : "");
  const scope = body.scope === "personal" ? "personal" : "public";
  const saved = await savePlace({
    label: text(body.label),
    address: text(body.address),
    postcode: text(body.postcode),
    lat: Number(body.lat),
    lng: Number(body.lng),
    kind: text(body.kind) || "place",
    source: body.source === "osm" ? "osm" : "user",
    osmId: typeof body.osmId === "string" && body.osmId ? body.osmId.slice(0, 60) : null,
    scope,
    ownerUserId: guard.user.id,
  });
  if (!saved.ok) return NextResponse.json({ error: saved.error }, { status: 400 });
  return NextResponse.json({ place: saved.place, created: saved.created });
}
