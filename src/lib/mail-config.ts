export type MailConfig = {
  from: string;
  replyTo: string;
  publicBaseUrl: string;
  /** Shown in email footers. */
  operatorName: string;
  /** Emails sent per worker step, and the pause between sends. */
  batchSize: number;
  delayMs: number;
  /** How long a sending row may stay locked before another worker retakes it. */
  lockTimeoutMs: number;
  /** Retry backoff base; attempt n waits base * 2^(n-1). */
  retryBaseMs: number;
  resendApiKey: string;
  webhookSecret: string;
};

function num(value: string | undefined, fallback: number, min: number): number {
  const parsed = Number.parseInt(value ?? "", 10);
  return Number.isFinite(parsed) && parsed >= min ? parsed : fallback;
}

export function readMailConfig(
  env: Record<string, string | undefined> = process.env,
): MailConfig {
  return {
    from: (env.MHC_MAIL_FROM ?? "My Hood Circle <hello@mail.myhoodcircle.com>").trim(),
    replyTo: (env.MHC_MAIL_REPLY_TO ?? "hello@myhoodcircle.com").trim(),
    publicBaseUrl: (env.MHC_PUBLIC_BASE_URL ?? "https://myhoodcircle.com").trim().replace(/\/+$/, ""),
    operatorName: (env.MHC_MAIL_OPERATOR ?? "Man Kit Kwok").trim(),
    batchSize: num(env.MHC_MAIL_BATCH_SIZE, 50, 1),
    delayMs: num(env.MHC_MAIL_DELAY_MS, 250, 0),
    lockTimeoutMs: num(env.MHC_MAIL_LOCK_TIMEOUT_MS, 10 * 60 * 1000, 1000),
    retryBaseMs: num(env.MHC_MAIL_RETRY_BASE_MS, 5 * 60 * 1000, 1),
    resendApiKey: (env.RESEND_API_KEY ?? "").trim(),
    webhookSecret: (env.RESEND_WEBHOOK_SECRET ?? "").trim(),
  };
}

/** Secret for signed email links; falls back to the session secret. */
export function linkSecret(env: Record<string, string | undefined> = process.env): string {
  const secret = (env.MHC_LINK_SECRET ?? env.MHC_SESSION_SECRET ?? "").trim();
  if (secret !== "") return secret;
  if (env.NODE_ENV === "production" || (env.DATABASE_URL ?? "").trim() !== "") {
    throw new Error("Set MHC_LINK_SECRET (or MHC_SESSION_SECRET) to sign email links.");
  }
  return "mhc-local-dev-link-secret";
}
