import { NextResponse } from "next/server";
import { appDb } from "@/lib/app-db";
import { campaignDeps } from "@/lib/jobs-core";
import { issueEmailCode } from "@/lib/organiser-profiles";
import { guardAccountWrite } from "@/lib/route-guard";

const MESSAGES = {
  invalid_email: "Please enter a valid email address.",
  rate_limited: "Too many codes requested. Please try again later.",
} as const;

/** Starts email verification. Responds immediately; the code is sent by the queue worker. */
export async function POST(request: Request) {
  const guard = await guardAccountWrite(request, "email-code", 10);
  if ("response" in guard) return guard.response;
  const body = (await request.json().catch(() => null)) as {
    email?: string;
    organiserName?: string;
  } | null;
  const deps = campaignDeps();
  const result = await issueEmailCode(appDb, {
    userId: guard.user.id,
    email: body?.email ?? "",
    organiserName: typeof body?.organiserName === "string" ? body.organiserName.slice(0, 120) : undefined,
    secret: deps.secret,
    ctx: deps.ctx,
  });
  if (result.status === "already_verified") return NextResponse.json({ status: "verified" });
  if (result.status === "sent") {
    return NextResponse.json({ status: "sent", expiresAt: result.expiresAt.toISOString() });
  }
  if (result.status === "too_soon") {
    return NextResponse.json(
      { error: `Please wait ${result.retryAfterSeconds} seconds before asking for another code.` },
      { status: 429 },
    );
  }
  return NextResponse.json({ error: MESSAGES[result.status] }, { status: result.status === "rate_limited" ? 429 : 400 });
}
