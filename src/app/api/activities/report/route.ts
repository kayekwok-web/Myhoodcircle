import { NextResponse } from "next/server";
import {
  insertActivityReport,
  isReportReason,
} from "@/lib/activity-reports";
import { getSessionUser } from "@/lib/auth";
import { isRateLimited, routeRateKey } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    if (isRateLimited(routeRateKey("activity-report"), 30, 60_000)) {
      return NextResponse.json(
        { error: "Too many reports. Try again shortly." },
        { status: 429 },
      );
    }

    const body = (await request.json()) as {
      activityId?: string;
      activitySlug?: string;
      activityName?: string;
      reason?: string;
      details?: string;
    };

    const activityId = body.activityId?.trim() ?? "";
    if (!activityId || activityId.length > 120) {
      return NextResponse.json(
        { error: "Activity is required." },
        { status: 400 },
      );
    }
    if (!isReportReason(body.reason)) {
      return NextResponse.json(
        { error: "Choose a report reason." },
        { status: 400 },
      );
    }

    const details =
      typeof body.details === "string" ? body.details.trim() : "";
    const user = await getSessionUser();

    await insertActivityReport({
      activityId,
      activitySlug: body.activitySlug?.trim() ?? "",
      activityName: body.activityName?.trim() ?? "",
      userId: user?.id ?? null,
      reason: body.reason,
      details,
    });

    // No public counter — acknowledge only.
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Could not submit report." },
      { status: 400 },
    );
  }
}
