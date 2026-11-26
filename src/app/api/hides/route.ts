import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { resolveCoupon } from "@/lib/coupon-links";
import { MAX_HIDES_PER_USER } from "@/lib/hide-config";
import {
  HIDE_KINDS,
  couponOrganiserId,
  type HideKind,
} from "@/lib/hides";
import {
  addHide,
  countUserHides,
  listUserHides,
  removeHide,
} from "@/lib/hides-db";
import { emailRateKey, isRateLimited } from "@/lib/rate-limit";
import { resolveActivity } from "@/lib/resolve-activity";

const NO_STORE = { "cache-control": "private, no-store" };

function isKind(value: unknown): value is HideKind {
  return typeof value === "string" && HIDE_KINDS.includes(value as HideKind);
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { signedIn: false, hides: [] },
      { headers: NO_STORE },
    );
  }
  return NextResponse.json(
    { signedIn: true, hides: await listUserHides(user.id) },
    { headers: NO_STORE },
  );
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Sign in to hide." }, { status: 401 });
    }
    if (isRateLimited(emailRateKey("hide", user.email), 60, 60_000)) {
      return NextResponse.json(
        { error: "Too many requests. Try again in a minute." },
        { status: 429 },
      );
    }
    const body = (await request.json()) as { kind?: unknown; itemId?: unknown };
    if (!isKind(body.kind) || typeof body.itemId !== "string") {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    let targetId: string;
    let organiserId: string;
    let label: string;
    if (body.kind === "activity" || body.kind === "activity_org") {
      const activity = await resolveActivity(body.itemId);
      if (!activity || !activity.published) {
        return NextResponse.json({ error: "Not found." }, { status: 404 });
      }
      organiserId = activity.organisationId;
      targetId = body.kind === "activity" ? activity.id : organiserId;
      label =
        body.kind === "activity" ? activity.name : activity.organisationName;
    } else {
      const coupon = await resolveCoupon(body.itemId);
      if (!coupon) {
        return NextResponse.json({ error: "Not found." }, { status: 404 });
      }
      organiserId = couponOrganiserId(coupon);
      targetId = body.kind === "coupon" ? coupon.id : organiserId;
      label = body.kind === "coupon" ? coupon.title : coupon.merchantName;
    }

    if ((await countUserHides(user.id)) >= MAX_HIDES_PER_USER) {
      return NextResponse.json(
        { error: "You've hidden a lot. Undo some from your Hidden list first." },
        { status: 400 },
      );
    }

    await addHide({ userId: user.id, kind: body.kind, targetId, organiserId, label });
    return NextResponse.json(
      { hide: { kind: body.kind, targetId, label } },
      { status: 201 },
    );
  } catch {
    return NextResponse.json({ error: "Could not hide." }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Sign in first." }, { status: 401 });
    }
    const body = (await request.json()) as { kind?: unknown; targetId?: unknown };
    if (!isKind(body.kind) || typeof body.targetId !== "string") {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    await removeHide(user.id, body.kind, body.targetId);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not undo." }, { status: 400 });
  }
}
