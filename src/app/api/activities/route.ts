import { NextResponse } from "next/server";
import { MAX_ACTIVITIES_PER_USER, parseActivityBody, type ActivityBody } from "@/lib/activity-input";
import { requireSignedInUser } from "@/lib/auth";
import { attachCouponToActivity, ownCouponIsFree } from "@/lib/coupon-links";
import { requireCursorEmailMatch, requireCursorPerson } from "@/lib/cursor-viewer";
import { sql } from "@/lib/db";
import { emailRateKey, isRateLimited } from "@/lib/rate-limit";
import {
  countOwnActivities,
  createUserActivity,
  listPublishedUserActivities,
} from "@/lib/user-activities";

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
    const body = (await request.json()) as ActivityBody;
    const draft = body.draft === true;

    const parsed = parseActivityBody(body, user, { draft });
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const input = parsed.value;

    if ((await countOwnActivities(user.id)) >= MAX_ACTIVITIES_PER_USER) {
      return NextResponse.json(
        { error: `You can have up to ${MAX_ACTIVITIES_PER_USER} activities, including drafts.` },
        { status: 400 },
      );
    }

    if (input.couponId && !(await ownCouponIsFree(input.couponId, user.id))) {
      return NextResponse.json(
        { error: "Choose one of your coupons that isn't attached to an activity." },
        { status: 400 },
      );
    }

    const activity = await createUserActivity({
      ownerUserId: user.id,
      ...input,
      published: !draft,
    });

    if (input.couponId) {
      const attached = await attachCouponToActivity(input.couponId, activity.id, user.id);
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
