import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { appDb } from "@/lib/app-db";
import { runCampaignJob, runMailJob, setPaused } from "@/lib/jobs-core";

type Ctx = { params: Promise<{ job: string }> };

function authorised(request: Request): boolean | null {
  const secret = (process.env.MHC_JOB_SECRET ?? "").trim();
  if (secret === "") return null;
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(secret);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Scheduler entry point. Call it from cron (for example every 5 minutes for
 * "mail" and hourly for "campaign") with `Authorization: Bearer $MHC_JOB_SECRET`.
 * Jobs: mail | campaign | all | pause | resume.
 */
export async function POST(request: Request, { params }: Ctx) {
  const ok = authorised(request);
  if (ok === null) return NextResponse.json({ error: "Not found." }, { status: 404 });
  if (!ok) return NextResponse.json({ error: "Unauthorised." }, { status: 401 });
  const { job } = await params;
  try {
    if (job === "pause" || job === "resume") {
      await setPaused(appDb, job === "pause");
      return NextResponse.json({ paused: job === "pause" });
    }
    if (job === "mail") return NextResponse.json({ mail: await runMailJob(appDb) });
    if (job === "campaign") return NextResponse.json({ campaign: await runCampaignJob(appDb) });
    if (job === "all") {
      const campaign = await runCampaignJob(appDb);
      return NextResponse.json({ campaign, mail: await runMailJob(appDb) });
    }
    return NextResponse.json({ error: "Unknown job." }, { status: 404 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Job failed." },
      { status: 500 },
    );
  }
}
