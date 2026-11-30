import type { Db } from "./db-port.ts";
import type { MailConfig } from "./mail-config.ts";

/**
 * Durable email queue. Request handlers and jobs only call enqueueEmail();
 * runEmailWorker() sends, with per-row status, retries and a send-time guard.
 */

export type EmailInput = {
  kind: string;
  to: string;
  toUserId?: string | null;
  subject: string;
  text: string;
  html?: string;
  headers?: Record<string, string>;
  /** Facts the send-time guard re-checks (profile id, campaign id ...). */
  payload?: Record<string, unknown>;
  /** One row per key; a second enqueue with the same key is a no-op. */
  dedupeKey?: string;
  /** Lower number is sent first. Transactional mail (codes) uses 1. */
  priority?: number;
  maxAttempts?: number;
};

export type QueuedEmail = {
  id: number;
  kind: string;
  to_email: string;
  to_user_id: string | null;
  subject: string;
  text_body: string;
  html_body: string;
  headers: Record<string, string>;
  payload: Record<string, unknown>;
  dedupe_key: string | null;
  attempts: number;
  max_attempts: number;
};

export async function enqueueEmail(
  db: Db,
  input: EmailInput,
  now: Date = new Date(),
): Promise<{ id: number | null; duplicate: boolean }> {
  const rows = await db.query<{ id: number | string }>(
    `insert into email_queue
       (kind, to_email, to_user_id, subject, text_body, html_body, headers, payload,
        dedupe_key, priority, max_attempts, next_attempt_at)
     values ($1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9, $10, $11, $12)
     on conflict (dedupe_key) do nothing
     returning id`,
    [
      input.kind,
      input.to.trim().toLowerCase(),
      input.toUserId ?? null,
      input.subject,
      input.text,
      input.html ?? "",
      JSON.stringify(input.headers ?? {}),
      JSON.stringify(input.payload ?? {}),
      input.dedupeKey ?? null,
      input.priority ?? 5,
      input.maxAttempts ?? 5,
      now,
    ],
  );
  return rows.length > 0
    ? { id: Number(rows[0].id), duplicate: false }
    : { id: null, duplicate: true };
}

export class SendError extends Error {
  readonly permanent: boolean;
  constructor(message: string, permanent: boolean) {
    super(message);
    this.permanent = permanent;
  }
}

export type OutgoingEmail = {
  from: string;
  replyTo: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  headers: Record<string, string>;
  idempotencyKey: string;
};

/** Resolves with a provider id; throws SendError. */
export type Mailer = (message: OutgoingEmail) => Promise<{ id: string }>;

/**
 * Re-checked just before sending. Returns a reason to skip the email for good,
 * `{ deferMs }` to try again later without using up an attempt, or null to send.
 */
export type SendGuard = (email: QueuedEmail) => Promise<string | { deferMs: number } | null>;

export type WorkerSummary = {
  sent: number;
  skipped: number;
  retrying: number;
  failed: number;
  deferred: number;
};

export function retryDelayMs(attempt: number, baseMs: number): number {
  return baseMs * 2 ** Math.max(0, attempt - 1);
}

/** Frees rows a crashed worker left in 'sending'. */
export async function releaseStaleLocks(
  db: Db,
  lockTimeoutMs: number,
  now: Date,
): Promise<number> {
  const rows = await db.query(
    `update email_queue set status = 'pending', locked_at = null
     where status = 'sending' and locked_at < $1 returning id`,
    [new Date(now.getTime() - lockTimeoutMs)],
  );
  return rows.length;
}

async function claimBatch(db: Db, limit: number, now: Date): Promise<QueuedEmail[]> {
  return db.query<QueuedEmail>(
    `update email_queue set status = 'sending', locked_at = $1, attempts = attempts + 1
     where id in (
       select id from email_queue
       where status = 'pending' and next_attempt_at <= $1
       order by priority, next_attempt_at, id
       limit $2
       for update skip locked
     )
     returning id, kind, to_email, to_user_id, subject, text_body, html_body, headers,
               payload, dedupe_key, attempts, max_attempts`,
    [now, limit],
  );
}

async function isAddressFailed(db: Db, email: string): Promise<boolean> {
  const rows = await db.query(
    `select 1 from email_address_status where email = $1 and status = 'failed'`,
    [email],
  );
  return rows.length > 0;
}

export type WorkerOptions = {
  guard?: SendGuard;
  now?: () => Date;
  sleep?: (ms: number) => Promise<void>;
  /** Stop after this many emails (a request budget for inline workers). */
  limit?: number;
};

/** One worker step: send up to cfg.batchSize due emails. Safe to run concurrently. */
export async function runEmailWorker(
  db: Db,
  mailer: Mailer,
  cfg: MailConfig,
  options: WorkerOptions = {},
): Promise<WorkerSummary> {
  const clock = options.now ?? (() => new Date());
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const summary: WorkerSummary = { sent: 0, skipped: 0, retrying: 0, failed: 0, deferred: 0 };

  await releaseStaleLocks(db, cfg.lockTimeoutMs, clock());
  const batch = await claimBatch(db, Math.min(cfg.batchSize, options.limit ?? cfg.batchSize), clock());

  for (const email of batch) {
    const verdict = (await isAddressFailed(db, email.to_email))
      ? "address bounced or complained"
      : ((await options.guard?.(email)) ?? null);
    if (verdict !== null && typeof verdict === "object") {
      await db.query(
        `update email_queue set status = 'pending', locked_at = null, attempts = attempts - 1,
                next_attempt_at = $2 where id = $1`,
        [email.id, new Date(clock().getTime() + verdict.deferMs)],
      );
      summary.deferred += 1;
      continue;
    }
    const skipReason = verdict;
    if (skipReason) {
      await db.query(
        `update email_queue set status = 'skipped', last_error = $2, locked_at = null where id = $1`,
        [email.id, skipReason],
      );
      summary.skipped += 1;
      continue;
    }
    try {
      const { id } = await mailer({
        from: cfg.from,
        replyTo: cfg.replyTo,
        to: email.to_email,
        subject: email.subject,
        text: email.text_body,
        html: email.html_body,
        headers: email.headers,
        idempotencyKey: `mhc-email-${email.id}`,
      });
      await db.query(
        `update email_queue set status = 'sent', provider_id = $2, sent_at = $3,
                last_error = null, locked_at = null where id = $1`,
        [email.id, id, clock()],
      );
      summary.sent += 1;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const permanent = error instanceof SendError && error.permanent;
      if (permanent || email.attempts >= email.max_attempts) {
        await db.query(
          `update email_queue set status = 'failed', last_error = $2, locked_at = null where id = $1`,
          [email.id, message.slice(0, 500)],
        );
        summary.failed += 1;
      } else {
        await db.query(
          `update email_queue set status = 'pending', last_error = $2, locked_at = null,
                  next_attempt_at = $3 where id = $1`,
          [
            email.id,
            message.slice(0, 500),
            new Date(clock().getTime() + retryDelayMs(email.attempts, cfg.retryBaseMs)),
          ],
        );
        summary.retrying += 1;
      }
    }
    if (cfg.delayMs > 0) await sleep(cfg.delayMs);
  }
  return summary;
}

export async function markAddressFailed(db: Db, email: string, reason: string): Promise<void> {
  await db.query(
    `insert into email_address_status (email, status, reason) values ($1, 'failed', $2)
     on conflict (email) do update set status = 'failed', reason = $2, updated_at = now()`,
    [email.trim().toLowerCase(), reason],
  );
}

/** Unsubscribe never overrides a bounce/complaint record. */
export async function markAddressUnsubscribed(db: Db, email: string): Promise<void> {
  await db.query(
    `insert into email_address_status (email, status, reason) values ($1, 'unsubscribed', 'unsubscribed')
     on conflict (email) do nothing`,
    [email.trim().toLowerCase()],
  );
}

export async function isAddressUnsubscribed(db: Db, email: string): Promise<boolean> {
  const rows = await db.query(
    `select 1 from email_address_status where email = $1 and status = 'unsubscribed'`,
    [email.trim().toLowerCase()],
  );
  return rows.length > 0;
}

/** Resend event types that mark an address as failed. */
export const FAILURE_EVENTS: ReadonlySet<string> = new Set(["email.bounced", "email.complained"]);

export async function handleProviderEvent(
  db: Db,
  event: { type: string; data?: { to?: string[] | string } },
): Promise<number> {
  if (!FAILURE_EVENTS.has(event.type)) return 0;
  const to = event.data?.to;
  const recipients = Array.isArray(to) ? to : typeof to === "string" ? [to] : [];
  for (const address of recipients) {
    await markAddressFailed(db, address, event.type);
  }
  return recipients.length;
}
