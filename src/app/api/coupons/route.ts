import { NextResponse } from "next/server";
import { resolvePostingProfile } from "@/lib/activity-service";
import { requireSignedInUser } from "@/lib/auth";
import { parseCouponBody, type CouponBody } from "@/lib/coupon-input";
import {
  LinkError,
  createUserCoupon,
  listUserCoupons,
} from "@/lib/coupon-links";
import { requireCursorEmailMatch, requireCursorPerson } from "@/lib/cursor-viewer";
import { emailRateKey, isRateLimited } from "@/lib/rate-limit";

export async function GET(request: Request) {
  try {
    const cursor = await requireCursorPerson(request);
    if (!cursor.ok) {
      return NextResponse.json(
        { error: "Could not load coupons.", coupons: [] },
        { status: 403 },
      );
    }
    return NextResponse.json({ coupons: await listUserCoupons() });
  } catch {
    return NextResponse.json(
      { error: "Could not load coupons.", coupons: [] },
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
    if (isRateLimited(emailRateKey("coupon-create", user.email), 10, 60_000)) {
      return NextResponse.json(
        { error: "Too many requests. Try again in a minute." },
        { status: 429 },
      );
    }

    const body = (await request.json()) as CouponBody & { organiserProfileId?: string };
    const draft = body.draft === true;
    const posting = await resolvePostingProfile(user, body.organiserProfileId ?? "");
    if (!posting.ok) return NextResponse.json({ error: posting.error }, { status: 400 });
    if (posting.profile.status !== "active") {
      return NextResponse.json(
        { error: `Please verify ${posting.profile.organiserName} before posting as it.` },
        { status: 400 },
      );
    }
    const parsed = parseCouponBody(
      {
        ...body,
        merchantName: body.merchantName?.trim() || (posting.profile.isDefault ? "" : posting.profile.organiserName),
      },
      user,
      { draft },
    );
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const coupon = await createUserCoupon({
      ownerUserId: user.id,
      ...parsed.value,
      organiserProfileId: posting.profile.id,
      published: !draft,
    });
    return NextResponse.json({ coupon }, { status: 201 });
  } catch (error) {
    if (error instanceof LinkError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "Could not create coupon." },
      { status: 400 },
    );
  }
}
