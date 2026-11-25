import { NextResponse } from "next/server";
import { requireCursorPerson } from "@/lib/cursor-viewer";
import { searchPlaces } from "@/lib/places";
import { isRateLimited, routeRateKey } from "@/lib/rate-limit";

export async function GET(request: Request) {
  try {
    const cursor = await requireCursorPerson(request);
    if (!cursor.ok) {
      return NextResponse.json({ error: cursor.error, results: [] }, { status: 403 });
    }

    if (isRateLimited(routeRateKey("places-search"), 30, 60_000)) {
      return NextResponse.json(
        { error: "Too many place searches. Try again shortly.", results: [] },
        { status: 429 },
      );
    }

    const q = new URL(request.url).searchParams.get("q") ?? "";
    const { results, queriedOsm } = await searchPlaces(q);
    return NextResponse.json({ results, queriedOsm });
  } catch {
    return NextResponse.json(
      { error: "Could not search places.", results: [] },
      { status: 500 },
    );
  }
}
