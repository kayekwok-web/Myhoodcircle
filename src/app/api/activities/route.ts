import { NextResponse } from "next/server";
import { requireOrganiser } from "@/lib/auth";
import { requireCursorEmailMatch } from "@/lib/cursor-viewer";
import {
  createUserActivity,
  listPublishedUserActivities,
} from "@/lib/user-activities";

export async function GET() {
  try {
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
    const user = await requireOrganiser();
    const match = await requireCursorEmailMatch(request, user.email);
    if (!match.ok) {
      return NextResponse.json({ error: match.error }, { status: 403 });
    }
    const body = (await request.json()) as {
      name?: string;
      organisationName?: string;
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

    // Organisation display name is locked to the verified domain — clients
    // cannot publish under an arbitrary / impersonated organisation name.
    const organisationName = user.orgDomain || user.email;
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
    const status = /sign in|organisers/i.test(message) ? 401 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
