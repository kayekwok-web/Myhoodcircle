import { NextResponse } from "next/server";
import {
  listLikedActivityIds,
  setActivityLike,
} from "@/lib/activity-likes";
import { getSessionUser, requireSignedInUser } from "@/lib/auth";
import { requireCursorEmailMatch } from "@/lib/cursor-viewer";
import { isRateLimited, routeRateKey } from "@/lib/rate-limit";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ ids: [] as string[] });
    }
    const ids = await listLikedActivityIds(user.id);
    return NextResponse.json({ ids });
  } catch {
    return NextResponse.json({ ids: [] as string[] });
  }
}

export async function POST(request: Request) {
  try {
    const user = await requireSignedInUser();
    const match = await requireCursorEmailMatch(request, user.email);
    if (!match.ok) {
      return NextResponse.json({ error: match.error }, { status: 403 });
    }
    if (isRateLimited(routeRateKey(`like:${user.id}`), 60, 60_000)) {
      return NextResponse.json(
        { error: "Too many like updates. Try again shortly." },
        { status: 429 },
      );
    }

    const body = (await request.json()) as {
      activityId?: string;
      liked?: boolean;
    };
    const activityId = body.activityId?.trim() ?? "";
    if (!activityId) {
      return NextResponse.json(
        { error: "Activity is required." },
        { status: 400 },
      );
    }
    if (typeof body.liked !== "boolean") {
      return NextResponse.json(
        { error: "liked must be true or false." },
        { status: 400 },
      );
    }

    await setActivityLike(user.id, activityId, body.liked);
    return NextResponse.json({ ok: true, liked: body.liked });
  } catch {
    return NextResponse.json(
      { error: "Could not update like." },
      { status: 400 },
    );
  }
}
