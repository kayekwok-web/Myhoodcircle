import { NextResponse } from "next/server";
import { requireCursorPerson } from "@/lib/cursor-viewer";
import { isValidCoords, upsertSavedPlace } from "@/lib/places";
import { isRateLimited, routeRateKey } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    const cursor = await requireCursorPerson(request);
    if (!cursor.ok) {
      return NextResponse.json({ error: cursor.error }, { status: 403 });
    }

    if (isRateLimited(routeRateKey("places-save"), 40, 60_000)) {
      return NextResponse.json(
        { error: "Too many place saves. Try again shortly." },
        { status: 429 },
      );
    }

    const body = (await request.json()) as {
      label?: string;
      lat?: number;
      lng?: number;
      kind?: string;
      osmId?: string | null;
      source?: "osm" | "user";
    };

    const lat = Number(body.lat);
    const lng = Number(body.lng);
    if (!body.label?.trim()) {
      return NextResponse.json({ error: "Place name is required." }, { status: 400 });
    }
    if (!isValidCoords(lat, lng)) {
      return NextResponse.json(
        { error: "Valid latitude and longitude are required." },
        { status: 400 },
      );
    }

    const place = await upsertSavedPlace({
      label: body.label,
      lat,
      lng,
      kind: body.kind,
      osmId: body.osmId,
      source: body.source === "user" ? "user" : "osm",
    });
    return NextResponse.json({ place }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not save place." }, { status: 400 });
  }
}
