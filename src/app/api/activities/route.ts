import { NextResponse } from "next/server";
import { requireSignedInUser } from "@/lib/auth";
import { requireCursorEmailMatch, requireCursorPerson } from "@/lib/cursor-viewer";
import {
  createUserActivity,
  listPublishedUserActivities,
} from "@/lib/user-activities";

export type PosterIdentityKind = "personal" | "home_business" | "company";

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
      return NextResponse.json({ error: cursor.error, activities: [] }, { status: 403 });
    }
    const activities = await listPublishedUserActivities();
    return NextResponse.json({ activities });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not load activities.";
    return NextResponse.json({ error: message, activities: [] }, { status: 500 });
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
      ageMin?: number | null;
      ageMax?: number | null;
      startsAt?: string | null;
      endsAt?: string | null;
      pins?: Array<{
        label: string;
        description?: string;
        lat: number;
        lng: number;
      }>;
    };

    if (!body.name?.trim()) {
      return NextResponse.json(
        { error: "Activity name is required." },
        { status: 400 },
      );
    }
    if (!body.pins?.length) {
      return NextResponse.json(
        { error: "Add at least one map pin." },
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
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Invalid poster identity.";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    const activity = await createUserActivity({
      ownerUserId: user.id,
      name: body.name,
      organisationName,
      keywords: body.keywords,
      suitableForText: body.suitableForText,
      ageMin: body.ageMin,
      ageMax: body.ageMax,
      startsAt: body.startsAt,
      endsAt: body.endsAt,
      pins: body.pins,
    });

    return NextResponse.json({ activity }, { status: 201 });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not create activity.";
    const status = /sign in/i.test(message) ? 401 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
