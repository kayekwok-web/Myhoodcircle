import { NextResponse } from "next/server";
import { requireSignedInUser } from "@/lib/auth";
import { attachCouponToActivity, ownCouponIsFree } from "@/lib/coupon-links";
import { requireCursorEmailMatch, requireCursorPerson } from "@/lib/cursor-viewer";
import { sql } from "@/lib/db";
import { safeHttpUrl } from "@/lib/links";
import { isValidCoords } from "@/lib/places";
import { emailRateKey, isRateLimited } from "@/lib/rate-limit";
import { resolveRepeatInput } from "@/lib/recurrence";
import {
  createUserActivity,
  listPublishedUserActivities,
} from "@/lib/user-activities";

export type PosterIdentityKind = "personal" | "home_business" | "company";

const MAX_ACTIVITIES_PER_USER = 20;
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
    if (isRateLimited(emailRateKey("activity-create", user.email), 10, 60_000)) {
      return NextResponse.json(
        { error: "Too many requests. Try again in a minute." },
        { status: 429 },
      );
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
      couponId?: string;
      pins?: Array<{
        label: string;
        description?: string;
        lat: number;
        lng: number;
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
      const lat = Number(pin.lat);
      const lng = Number(pin.lng);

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

    const sourceUrl = body.sourceUrl?.trim() ?? "";
    if (sourceUrl && !safeHttpUrl(sourceUrl)) {
      return NextResponse.json(
        { error: "The link must start with http:// or https://." },
        { status: 400 },
      );
    }

    const owned = await sql<{ n: string }>(
      `select count(*)::text as n from user_activities where owner_user_id = $1`,
      [user.id],
    );
    if (Number(owned[0]?.n ?? 0) >= MAX_ACTIVITIES_PER_USER) {
      return NextResponse.json(
        { error: `You can post up to ${MAX_ACTIVITIES_PER_USER} activities.` },
        { status: 400 },
      );
    }

    const couponId = body.couponId?.trim() ?? "";
    if (couponId && !(await ownCouponIsFree(couponId, user.id))) {
      return NextResponse.json(
        { error: "Choose one of your coupons that isn't attached to an activity." },
        { status: 400 },
      );
    }

    const activity = await createUserActivity({
      ownerUserId: user.id,
      name,
      organisationName,
      keywords,
      suitableForText: body.suitableForText,
      description: body.description,
      priceText: body.priceText,
      sourceUrl,
      ageMin: body.ageMin,
      ageMax: body.ageMax,
      startsAt: body.startsAt,
      endsAt: body.endsAt,
      recurrence: repeatRule.pattern,
      recurrenceEndsOn: repeatRule.endsOn,
      pins,
    });

    if (couponId) {
      const attached = await attachCouponToActivity(couponId, activity.id, user.id);
      if (!attached) {
        await sql(`delete from user_activities where id = $1`, [activity.id]);
        return NextResponse.json(
          { error: "That coupon was just attached elsewhere. Pick another." },
          { status: 409 },
        );
      }
    }

    return NextResponse.json({ activity }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Could not create activity." },
      { status: 400 },
    );
  }
}
