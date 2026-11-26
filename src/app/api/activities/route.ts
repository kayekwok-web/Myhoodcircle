import { NextResponse } from "next/server";
import { requireSignedInUser } from "@/lib/auth";
import { resolveRepeatInput } from "@/lib/recurrence";
import { requireCursorEmailMatch, requireCursorPerson } from "@/lib/cursor-viewer";
import {
  getSavedPlaceById,
  isValidCoords,
} from "@/lib/places";
import {
  createUserActivity,
  listPublishedUserActivities,
} from "@/lib/user-activities";

export type PosterIdentityKind = "personal" | "home_business" | "company";

const MAX_PINS = 40;
const MAX_NAME = 160;
const MAX_KEYWORDS = 24;
const MAX_KEYWORD_LEN = 48;
const MAX_SUITABLE = 280;
const MAX_PIN_LABEL = 120;
const MAX_PIN_DESC = 400;

function resolvePosterLabel(input: {
  kind: PosterIdentityKind;
  displayName: string;
  email: string;
  businessName?: string;
}): string {
  if (input.kind === "personal") {
    return input.displayName.trim() || input.email.split("@")[0] || "Neighbour";
  }
  const business = input.businessName?.trim() ?? "";
  if (!business) {
    throw new Error("Enter a business name for this identity.");
  }
  if (business.length > 120) {
    throw new Error("Business name is too long.");
  }
  return business;
}

export async function GET(request: Request) {
  try {
    const cursor = await requireCursorPerson(request);
    if (!cursor.ok) {
      return NextResponse.json(
        { error: "Could not load activities.", activities: [] },
        { status: 403 },
      );
    }
    const activities = await listPublishedUserActivities();
    return NextResponse.json({ activities });
  } catch {
    return NextResponse.json(
      { error: "Could not load activities.", activities: [] },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireSignedInUser();
    const match = await requireCursorEmailMatch(request, user.email);
    if (!match.ok) {
      return NextResponse.json({ error: match.error }, { status: 403 });
    }
    const body = (await request.json()) as {
      name?: string;
      posterIdentity?: PosterIdentityKind;
      businessName?: string;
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
    if ((body.keywords?.length ?? 0) > MAX_KEYWORDS) {
      return NextResponse.json({ error: "Too many keywords." }, { status: 400 });
    }
    if ((body.suitableForText?.length ?? 0) > MAX_SUITABLE) {
      return NextResponse.json(
        { error: "Suitable-for text is too long." },
        { status: 400 },
      );
    }

    const kind: PosterIdentityKind =
      body.posterIdentity === "home_business" || body.posterIdentity === "company"
        ? body.posterIdentity
        : "personal";

    let organisationName: string;
    try {
      organisationName = resolvePosterLabel({
        kind,
        displayName: user.displayName,
        email: user.email,
        businessName: body.businessName,
      });
    } catch {
      return NextResponse.json(
        { error: "Invalid poster identity." },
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

    const activity = await createUserActivity({
      ownerUserId: user.id,
      name,
      organisationName,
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

    return NextResponse.json({ activity }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Could not create activity." },
      { status: 400 },
    );
  }
}
