import { Resend } from "resend";
import { DRY_RUN_PREVIEW_COUNT, MAX_PER_RUN, varsFor, type SenderConfig } from "./config.ts";
import type { Db } from "./db.ts";
import { renderEmail, type RenderedEmail } from "./email-templates.ts";
import type { RecipientRow, RecipientType } from "./recipients.ts";
import { unsubscribeUrl } from "./unsubscribe.ts";

export type Recipient = RecipientRow & { id?: number };

export type OutgoingMessage = {
  from: string;
  to: string;
  replyTo: string;
  subject: string;
  text: string;
  html: string;
  headers: Record<string, string>;
  idempotencyKey?: string;
};

export type Mailer = (message: OutgoingMessage) => Promise<{ error: string | null }>;

export function resendMailer(apiKey: string): Mailer {
  const resend = new Resend(apiKey);
  return async ({ idempotencyKey, ...message }) => {
    const { error } = await resend.emails.send(
      {
        from: message.from,
        to: message.to,
        replyTo: message.replyTo,
        subject: message.subject,
        text: message.text,
        html: message.html,
        headers: message.headers,
      },
      idempotencyKey ? { idempotencyKey } : undefined,
    );
    return { error: error ? `${error.name}: ${error.message}` : null };
  };
}

export function buildMessage(
  recipient: Recipient,
  config: SenderConfig,
): { message: OutgoingMessage; email: RenderedEmail } {
  const url = unsubscribeUrl(config.publicBaseUrl, recipient.email, config.unsubscribeSecret);
  const email = renderEmail(recipient.type satisfies RecipientType, varsFor(recipient, config), url);
  return {
    email,
    message: {
      from: config.from,
      to: recipient.email,
      replyTo: config.replyTo,
      subject: email.subject,
      text: email.text,
      html: email.html,
      headers: {
        "List-Unsubscribe": `<mailto:${config.unsubscribeMailto}?subject=unsubscribe>, <${url}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
      idempotencyKey: recipient.id === undefined ? undefined : `outreach-recipient-${recipient.id}`,
    },
  };
}

export async function importRecipients(db: Db, rows: RecipientRow[]): Promise<number> {
  let added = 0;
  for (const row of rows) {
    const inserted = await db.query(
      `insert into outreach_recipients (email, type, org_name) values ($1, $2, $3)
       on conflict (email) do nothing returning id`,
      [row.email, row.type, row.org_name],
    );
    added += inserted.length;
  }
  return added;
}

export async function pendingRecipients(db: Db, limit = MAX_PER_RUN): Promise<Recipient[]> {
  const capped = Math.max(1, Math.min(limit, MAX_PER_RUN));
  return db.query<Recipient>(
    `select id, email, type, org_name from outreach_recipients
     where status = 'pending' order by id limit $1`,
    [capped],
  );
}

export async function existingStatuses(db: Db, emails: string[]): Promise<Map<string, string>> {
  if (emails.length === 0) return new Map();
  const found = await db.query<{ email: string; status: string }>(
    "select email, status from outreach_recipients where email = any($1::text[])",
    [emails],
  );
  return new Map(found.map((r) => [r.email, r.status]));
}

export function dryRun(recipients: Recipient[], config: SenderConfig): string[] {
  return recipients.slice(0, DRY_RUN_PREVIEW_COUNT).map((recipient, index) => {
    const { message } = buildMessage(recipient, config);
    return [
      `--- Preview ${index + 1} of ${Math.min(recipients.length, DRY_RUN_PREVIEW_COUNT)} ---`,
      `From:     ${message.from}`,
      `To:       ${message.to}`,
      `Reply-To: ${message.replyTo}`,
      `Subject:  ${message.subject}`,
      `List-Unsubscribe: ${message.headers["List-Unsubscribe"]}`,
      "",
      message.text,
    ].join("\n");
  });
}

export type SendSummary = { sent: number; failed: number; skipped: number };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function sendBatch(
  db: Db,
  mailer: Mailer,
  config: SenderConfig,
  options: { limit?: number; wait?: (ms: number) => Promise<void>; log?: (line: string) => void } = {},
): Promise<SendSummary> {
  const wait = options.wait ?? sleep;
  const log = options.log ?? (() => {});
  const batch = await pendingRecipients(db, options.limit);
  const summary: SendSummary = { sent: 0, failed: 0, skipped: 0 };
  let first = true;
  for (const recipient of batch) {
    const stillPending = await db.query(
      "select 1 from outreach_recipients where id = $1 and status = 'pending'",
      [recipient.id],
    );
    if (stillPending.length === 0) {
      summary.skipped++;
      continue;
    }
    if (!first) await wait(config.delayMs);
    first = false;
    let error: string | null;
    try {
      error = (await mailer(buildMessage(recipient, config).message)).error;
    } catch (caught) {
      error = caught instanceof Error ? caught.message : String(caught);
    }
    if (error === null) {
      await db.query(
        "update outreach_recipients set status = 'sent', sent_at = now() where id = $1 and status = 'pending'",
        [recipient.id],
      );
      summary.sent++;
      log(`sent    ${recipient.email}`);
    } else {
      await db.query(
        "update outreach_recipients set status = 'failed' where id = $1 and status = 'pending'",
        [recipient.id],
      );
      summary.failed++;
      log(`failed  ${recipient.email}: ${error}`);
    }
  }
  return summary;
}
