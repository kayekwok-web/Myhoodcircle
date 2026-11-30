/**
 * Starts a small in-process worker for local development, where nothing else
 * would call the scheduler endpoint. It is on by default only with the local
 * PGlite database; set MHC_INLINE_WORKER=1 to force it on, 0 to force it off.
 * Production should call POST /api/jobs/[job] from a real scheduler instead.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const flag = (process.env.MHC_INLINE_WORKER ?? "").trim();
  const local = (process.env.DATABASE_URL ?? "").trim() === "";
  const enabled = flag === "1" || (flag !== "0" && local && process.env.NODE_ENV !== "test");
  if (!enabled) return;

  const g = globalThis as typeof globalThis & { __mhcInlineWorker?: boolean };
  if (g.__mhcInlineWorker) return;
  g.__mhcInlineWorker = true;

  const { appDb } = await import("@/lib/app-db");
  const { runCampaignJob, runMailJob } = await import("@/lib/jobs-core");

  let mailRunning = false;
  let campaignRunning = false;
  const mailTimer = setInterval(() => {
    if (mailRunning) return;
    mailRunning = true;
    runMailJob(appDb)
      .catch((error: unknown) => console.error("[inline-worker] mail job failed", error))
      .finally(() => {
        mailRunning = false;
      });
  }, 15_000);
  const campaignTimer = setInterval(() => {
    if (campaignRunning) return;
    campaignRunning = true;
    runCampaignJob(appDb)
      .catch((error: unknown) => console.error("[inline-worker] campaign job failed", error))
      .finally(() => {
        campaignRunning = false;
      });
  }, 3_600_000);
  mailTimer.unref?.();
  campaignTimer.unref?.();
}
