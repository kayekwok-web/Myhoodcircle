import { NextResponse } from "next/server";
import { requireSignedInUser } from "@/lib/auth";
import {
  LinkError,
  createUserCoupon,
  listUserCoupons,
} from "@/lib/coupon-links";
import { requireCursorEmailMatch, requireCursorPerson } from "@/lib/cursor-viewer";
import { emailRateKey, isRateLimited } from "@/lib/rate-limit";

const MAX_TITLE = 120;
const MAX_MERCHANT = 120;
const MAX_OFFER = 300;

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

function isRealDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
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

    const body = (await request.json()) as {
      title?: string;
      merchantName?: string;
      offer?: string;
      validUntil?: string;
      activityId?: string;
    };

    const title = body.title?.trim() ?? "";
    const offer = body.offer?.trim() ?? "";
    const merchantName =
      body.merchantName?.trim() ||
      user.displayName.trim() ||
      user.email.split("@")[0];
    if (!title || !offer) {
      return NextResponse.json(
        { error: "Add a coupon title and the offer." },
        { status: 400 },
      );
    }
    if (
      title.length > MAX_TITLE ||
      offer.length > MAX_OFFER ||
      merchantName.length > MAX_MERCHANT
    ) {
      return NextResponse.json({ error: "Text is too long." }, { status: 400 });
    }
    const validUntil = body.validUntil?.trim() || null;
    if (validUntil && !isRealDate(validUntil)) {
      return NextResponse.json(
        { error: "Enter a valid expiry date." },
        { status: 400 },
      );
    }

    const coupon = await createUserCoupon({
      ownerUserId: user.id,
      title,
      merchantName,
      offer,
      validUntil,
      activityId: body.activityId?.trim() || null,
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
