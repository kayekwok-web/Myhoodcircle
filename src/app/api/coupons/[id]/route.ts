import { NextResponse } from "next/server";
import { requireSignedInUser } from "@/lib/auth";
import { parseCouponBody, type CouponBody } from "@/lib/coupon-input";
import { LinkError, getOwnCoupon, updateUserCoupon } from "@/lib/coupon-links";
import { requireCursorEmailMatch } from "@/lib/cursor-viewer";
import { resolveActivity } from "@/lib/resolve-activity";
import { emailRateKey, isRateLimited } from "@/lib/rate-limit";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Ctx) {
  try {
    const user = await requireSignedInUser();
    const match = await requireCursorEmailMatch(request, user.email);
    if (!match.ok) {
      return NextResponse.json({ error: match.error }, { status: 403 });
    }
    const { id } = await params;
    const coupon = await getOwnCoupon(id, user.id);
    if (!coupon) {
      return NextResponse.json({ error: "Coupon not found." }, { status: 404 });
    }
    const linked = coupon.activityId ? await resolveActivity(coupon.activityId) : undefined;
    return NextResponse.json(
      {
        coupon,
        activity: linked
          ? {
              id: linked.id,
              name: linked.name,
              organisationName: linked.organisationName,
              profileId: linked.organiser?.profileId ?? null,
            }
          : null,
      },
      { headers: { "cache-control": "private, no-store" } },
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
    if (isRateLimited(emailRateKey("coupon-edit", user.email), 20, 60_000)) {
      return NextResponse.json(
        { error: "Too many requests. Try again in a minute." },
        { status: 429 },
      );
    }
    const { id } = await params;
    const existing = await getOwnCoupon(id, user.id);
    if (!existing) {
      return NextResponse.json({ error: "Coupon not found." }, { status: 404 });
    }
    const body = (await request.json()) as CouponBody;
    const draft = body.draft === true;
    if (draft && !existing.draft) {
      return NextResponse.json(
        { error: "A published coupon can't go back to a draft." },
        { status: 400 },
      );
    }
    const parsed = parseCouponBody(
      { ...body, merchantName: body.merchantName?.trim() || existing.merchantName },
      user,
      { draft },
    );
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const coupon = await updateUserCoupon(existing.id, user.id, {
      ...parsed.value,
      published: !draft,
    });
    if (!coupon) {
      return NextResponse.json({ error: "Coupon not found." }, { status: 404 });
    }
    return NextResponse.json({ coupon });
  } catch (error) {
    if (error instanceof LinkError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: "Could not save coupon." }, { status: 400 });
  }
}
