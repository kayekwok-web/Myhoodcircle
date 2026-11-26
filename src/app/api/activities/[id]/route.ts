import { NextResponse } from "next/server";
import { requireSignedInUser } from "@/lib/auth";
import { resolveRepeatInput } from "@/lib/recurrence";
import { requireCursorEmailMatch } from "@/lib/cursor-viewer";
import {
  getSavedPlaceById,
  isValidCoords,
} from "@/lib/places";
import {
  getOwnedActivityRow,
  getUserActivityBySlugOrId,
  updateUserActivity,
} from "@/lib/user-activities";

const MAX_PINS = 40;
const MAX_NAME = 160;
const MAX_KEYWORDS = 24;
const MAX_KEYWORD_LEN = 48;
const MAX_SUITABLE = 280;
const MAX_PIN_LABEL = 120;
const MAX_PIN_DESC = 400;
const MAX_DESCRIPTION = 2000;
const MAX_PRICE = 120;
const MAX_SOURCE = 500;

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const user = await requireSignedInUser();
    const match = await requireCursorEmailMatch(request, user.email);
    if (!match.ok) {
      return NextResponse.json({ error: match.error }, { status: 403 });
    }
    const row = await getOwnedActivityRow(id, user.id);
    if (!row) {
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }
    const activity = await getUserActivityBySlugOrId(row.id);
    if (!activity) {
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }
    return NextResponse.json({ activity });
  } catch {
    return NextResponse.json({ error: "Could not load activity." }, { status: 400 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    const { id } = await context.params;
    const user = await requireSignedInUser();
    const match = await requireCursorEmailMatch(request, user.email);
    if (!match.ok) {
      return NextResponse.json({ error: match.error }, { status: 403 });
    }

    const body = (await request.json()) as {
      name?: string;
      keywords?: string[];
      suitableForText?: string;
      description?: string;
      priceText?: string;
      sourceUrl?: string;
      ageMin?: number | null;
      ageMax?: number | null;
      startsAt?: string | null;
      endsAt?: string | null;
      repeat?: string;
      repeatUntil?: string;
      pins?: Array<{
        label: string;
        description?: string;
        lat: number;
        lng: number;
        placeId?: string;
      }>;
    };

    const name = body.name?.trim() ?? "";
    if (!name) {
      return NextResponse.json(
        { error: "Activity name is required." },
        { status: 400 },
      );
    }
    if (name.length > MAX_NAME) {
      return NextResponse.json({ error: "Activity name is too long." }, { status: 400 });
    }
    if (!body.pins?.length) {
      return NextResponse.json(
        { error: "Add at least one map pin." },
        { status: 400 },
      );
    }
    if (body.pins.length > MAX_PINS) {
      return NextResponse.json(
        { error: `At most ${MAX_PINS} pins per activity.` },
        { status: 400 },
      );
    }
    if ((body.description?.length ?? 0) > MAX_DESCRIPTION) {
      return NextResponse.json(
        { error: "Description is too long." },
        { status: 400 },
      );
    }
    if ((body.priceText?.length ?? 0) > MAX_PRICE) {
      return NextResponse.json({ error: "Price text is too long." }, { status: 400 });
    }
    if ((body.sourceUrl?.length ?? 0) > MAX_SOURCE) {
      return NextResponse.json({ error: "Source URL is too long." }, { status: 400 });
    }
    if ((body.suitableForText?.length ?? 0) > MAX_SUITABLE) {
      return NextResponse.json(
        { error: "Suitable-for text is too long." },
        { status: 400 },
      );
    }

    const pins: Array<{
      label: string;
      description?: string;
      lat: number;
      lng: number;
    }> = [];

    for (const pin of body.pins) {
      const label = (pin.label ?? "").trim().slice(0, MAX_PIN_LABEL) || "Pin";
      const description = (pin.description ?? "").trim().slice(0, MAX_PIN_DESC);
      let lat = Number(pin.lat);
      let lng = Number(pin.lng);

      if (pin.placeId?.trim()) {
        const saved = await getSavedPlaceById(pin.placeId.trim());
        if (!saved) {
          return NextResponse.json(
            { error: "A selected place was not found. Search again." },
            { status: 400 },
          );
        }
        lat = saved.lat;
        lng = saved.lng;
      }

      if (!isValidCoords(lat, lng)) {
        return NextResponse.json(
          { error: "Each pin needs valid map coordinates." },
          { status: 400 },
        );
      }

      pins.push({ label, description, lat, lng });
    }

    const keywords = (body.keywords ?? [])
      .map((k) => k.trim().slice(0, MAX_KEYWORD_LEN))
      .filter(Boolean)
      .slice(0, MAX_KEYWORDS);

    const repeatRule = resolveRepeatInput({
      repeat: body.repeat,
      repeatUntil: body.repeatUntil,
      startsAt: body.startsAt,
      endsAt: body.endsAt,
    });
    if (!repeatRule.ok) {
      return NextResponse.json({ error: repeatRule.error }, { status: 400 });
    }

    const result = await updateUserActivity({
      activityId: id,
      ownerUserId: user.id,
      name,
      keywords,
      suitableForText: body.suitableForText,
      description: body.description,
      priceText: body.priceText,
      sourceUrl: body.sourceUrl,
      ageMin: body.ageMin,
      ageMax: body.ageMax,
      startsAt: body.startsAt,
      endsAt: body.endsAt,
      recurrence: repeatRule.pattern,
      recurrenceEndsOn: repeatRule.endsOn,
      pins,
    });

    return NextResponse.json({ activity: result.activity });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not update activity.";
    const status = message === "Activity not found." ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
