import { NextResponse } from "next/server";
import { Resend } from "resend";
import { appDb } from "@/lib/app-db";
import { handleProviderEvent } from "@/lib/email-queue";

/** Resend delivery events: bounces and complaints mark the address as failed. */
export async function POST(request: Request) {
  const secret = (process.env.RESEND_WEBHOOK_SECRET ?? "").trim();
  if (secret === "") return NextResponse.json({ error: "Not found." }, { status: 404 });
  const payload = await request.text();
  const resend = new Resend("re_webhook_verify_only");
  let event;
  try {
    event = resend.webhooks.verify({
      payload,
      headers: {
        id: request.headers.get("svix-id") ?? "",
        timestamp: request.headers.get("svix-timestamp") ?? "",
        signature: request.headers.get("svix-signature") ?? "",
      },
      webhookSecret: secret,
    });
  } catch {
    return NextResponse.json({ error: "Invalid signature." }, { status: 400 });
  }
  await handleProviderEvent(appDb, event as { type: string; data?: { to?: string[] } });
  return NextResponse.json({ ok: true });
}
