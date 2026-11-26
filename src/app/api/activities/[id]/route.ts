import { NextResponse } from "next/server";
import { parseActivityBody, type ActivityBody } from "@/lib/activity-input";
import { requireSignedInUser } from "@/lib/auth";
import { requireCursorEmailMatch } from "@/lib/cursor-viewer";
import { sql } from "@/lib/db";
import { emailRateKey, isRateLimited } from "@/lib/rate-limit";
import {
  activityFormFromRecord,
  getOwnActivityRecord,
  updateUserActivity,
} from "@/lib/user-activities";

type Ctx = { params: Promise<{ id: string }> };

const NO_STORE = { "cache-control": "private, no-store" };

export async function GET(request: Request, { params }: Ctx) {
  try {
    const user = await requireSignedInUser();
    const match = await requireCursorEmailMatch(request, user.email);
    if (!match.ok) {
      return NextResponse.json({ error: match.error }, { status: 403 });
    }
    const { id } = await params;
    const record = await getOwnActivityRecord(id, user.id);
    if (!record) {
      return NextResponse.json({ error: "Activity not found." }, { status: 404 });
    }
    const coupons = await sql<{ id: string; title: string }>(
      `select id, title from user_coupons where activity_id = $1 and owner_user_id = $2 limit 1`,
      [record.row.id, user.id],
    );
    return NextResponse.json(
      {
        id: record.row.id,
        slug: record.row.slug,
        published: record.row.published,
        form: activityFormFromRecord(record, user),
        coupon: coupons[0] ?? null,
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  }
}

/** Save changes, save as draft, or publish a draft (draft: false). Owner only. */
export async function PATCH(request: Request, { params }: Ctx) {
  try {
    const user = await requireSignedInUser();
    const match = await requireCursorEmailMatch(request, user.email);
    if (!match.ok) {
      return NextResponse.json({ error: match.error }, { status: 403 });
    }
    if (isRateLimited(emailRateKey("activity-edit", user.email), 20, 60_000)) {
      return NextResponse.json(
        { error: "Too many requests. Try again in a minute." },
        { status: 429 },
      );
    }
    const { id } = await params;
    const existing = await getOwnActivityRecord(id, user.id);
    if (!existing) {
      return NextResponse.json({ error: "Activity not found." }, { status: 404 });
    }

    const body = (await request.json()) as ActivityBody;
    const draft = body.draft === true;
    if (draft && existing.row.published) {
      return NextResponse.json(
        { error: "A published activity can't go back to a draft." },
        { status: 400 },
      );
    }

    const parsed = parseActivityBody(body, user, { draft });
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { couponId: _ignored, ...input } = parsed.value;
    void _ignored;

    const activity = await updateUserActivity(existing.row.id, user.id, {
      ...input,
      published: !draft,
    });
    if (!activity) {
      return NextResponse.json({ error: "Activity not found." }, { status: 404 });
    }
    return NextResponse.json({ activity });
  } catch {
    return NextResponse.json({ error: "Could not save activity." }, { status: 400 });
  }
}
