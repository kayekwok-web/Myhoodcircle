import { NextResponse } from "next/server";
import { appDb } from "@/lib/app-db";
import { campaignDeps } from "@/lib/jobs-core";
import { checkEmailCode } from "@/lib/organiser-profiles";
import { guardAccountWrite } from "@/lib/route-guard";

export async function POST(request: Request) {
  const guard = await guardAccountWrite(request, "email-code-check", 20);
  if ("response" in guard) return guard.response;
  const body = (await request.json().catch(() => null)) as { email?: string; code?: string } | null;
  const result = await checkEmailCode(appDb, {
    userId: guard.user.id,
    email: body?.email ?? "",
    code: String(body?.code ?? ""),
    secret: campaignDeps().secret,
  });
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 });
  return NextResponse.json({ status: "verified" });
}
