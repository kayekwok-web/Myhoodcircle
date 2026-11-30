import { readCampaignConfig } from "./campaign-config.ts";
import type { Db } from "./db-port.ts";
import { runEmailWorker, type Mailer, type WorkerSummary } from "./email-queue.ts";
import { linkSecret, readMailConfig } from "./mail-config.ts";
import { consoleMailer, resendMailer } from "./mailer.ts";
import {
  campaignSendGuard,
  runCampaign,
  setCampaignPaused,
  type CampaignDeps,
  type CampaignRunSummary,
} from "./verification-campaign.ts";

type Env = Record<string, string | undefined>;

export function campaignDeps(env: Env = process.env): CampaignDeps {
  const mail = readMailConfig(env);
  return {
    cfg: readCampaignConfig(env),
    ctx: { baseUrl: mail.publicBaseUrl, operatorName: mail.operatorName },
    secret: linkSecret(env),
  };
}

export function pickMailer(env: Env = process.env): Mailer {
  const { resendApiKey } = readMailConfig(env);
  if (resendApiKey !== "") return resendMailer(resendApiKey);
  if (env.NODE_ENV === "production" || (env.DATABASE_URL ?? "").trim() !== "") {
    return async () => {
      throw new Error("RESEND_API_KEY is not set.");
    };
  }
  return consoleMailer();
}

/** Sends due emails in rate-limited steps until the queue is empty or maxSteps is reached. */
export async function runMailJob(
  db: Db,
  env: Env = process.env,
  options: { maxSteps?: number; mailer?: Mailer; now?: () => Date } = {},
): Promise<WorkerSummary> {
  const cfg = readMailConfig(env);
  const deps = campaignDeps(env);
  const mailer = options.mailer ?? pickMailer(env);
  const now = options.now ?? (() => new Date());
  const total: WorkerSummary = { sent: 0, skipped: 0, retrying: 0, failed: 0, deferred: 0 };
  for (let step = 0; step < (options.maxSteps ?? 10); step += 1) {
    const summary = await runEmailWorker(db, mailer, cfg, {
      now,
      guard: campaignSendGuard(db, deps, now),
    });
    for (const key of Object.keys(total) as (keyof WorkerSummary)[]) total[key] += summary[key];
    const handled = Object.values(summary).reduce((a, b) => a + b, 0);
    if (handled < cfg.batchSize) break;
  }
  return total;
}

export async function runCampaignJob(
  db: Db,
  env: Env = process.env,
  now: Date = new Date(),
): Promise<CampaignRunSummary> {
  return runCampaign(db, campaignDeps(env), now);
}

export async function setPaused(db: Db, paused: boolean): Promise<void> {
  await setCampaignPaused(db, paused);
}
