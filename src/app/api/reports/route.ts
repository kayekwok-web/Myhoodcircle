import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { resolveCoupon } from "@/lib/coupon-links";
import { isRateLimited, routeRateKey } from "@/lib/rate-limit";
import { isReportReason, type ReportKind } from "@/lib/report-reasons";
import { insertActivityReport, insertCouponReport } from "@/lib/reports";
import { resolveActivity } from "@/lib/resolve-activity";

/** Reports are private: nothing public counts them. */
export async function POST(request: Request) {
  try {
    if (isRateLimited(routeRateKey("report"), 60, 60_000)) {
      return NextResponse.json(
        { error: "Too many reports. Try again shortly." },
        { status: 429 },
      );
    }
    const body = (await request.json()) as {
      kind?: unknown;
      itemId?: unknown;
      reason?: unknown;
      details?: unknown;
    };
    if (body.kind !== "activity" && body.kind !== "coupon") {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    const kind: ReportKind = body.kind;
    if (typeof body.itemId !== "string" || body.itemId.length > 120) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }
    if (!isReportReason(kind, body.reason)) {
      return NextResponse.json({ error: "Choose a reason." }, { status: 400 });
    }
    const details =
      typeof body.details === "string" ? body.details.trim().slice(0, 2000) : "";
    const user = await getSessionUser();

    if (kind === "activity") {
      const activity = await resolveActivity(body.itemId);
      if (!activity) {
        return NextResponse.json({ error: "Not found." }, { status: 404 });
      }
      await insertActivityReport({
        activityId: activity.id,
        activitySlug: activity.slug,
        activityName: activity.name,
        userId: user?.id ?? null,
        reason: body.reason,
        details,
      });
    } else {
      const coupon = await resolveCoupon(body.itemId);
      if (!coupon) {
        return NextResponse.json({ error: "Not found." }, { status: 404 });
      }
      await insertCouponReport({
        couponId: coupon.id,
        couponTitle: coupon.title,
        userId: user?.id ?? null,
        reason: body.reason,
        details,
      });
    }
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Could not send report." }, { status: 400 });
  }
}
