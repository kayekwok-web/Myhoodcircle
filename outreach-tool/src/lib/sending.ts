import { sql } from "./db.ts";
import {
  assertCampaignContent,
  evaluateEligibility,
  isValidEmail,
  normaliseEmail,
  RuleError,
} from "./campaign-rules.ts";
import { CAMPAIGN_CATEGORY, LIMITS, OWNER_EMAIL, sendPacing, type CampaignKey } from "./constants.ts";
import { getContactsByIds, type Contact } from "./contacts.ts";
import { composeEmail, hasRequiredFooter, type PreparedEmail } from "./email-format.ts";
import { getMailConfig, type MailConfig, type MailMode } from "./mail-provider.ts";
import { isSuppressed, suppressedSet } from "./suppression.ts";
import { getTokenSecret, signToken } from "./tokens.ts";

export type DeliveryResult = { result: "sent" | "dry-run" | "failed" | "blocked"; detail: string };

/**
 * The only function that hands a message to a provider. It re-checks the
 * rules at the last moment, so no caller can skip the footer, the
 * suppression list or the social media exclusion.
 */
export async function deliver(
  email: PreparedEmail,
  ctx: { kind: "campaign" | "test"; runId: number | null; contactId: number | null; config: MailConfig },
): Promise<DeliveryResult> {
  const log = async (r: DeliveryResult) => {
    await sql(
      `insert into send_log (run_id, contact_id, recipient, campaign, kind, mode, result, detail, preview)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [
        ctx.runId,
        ctx.contactId,
        email.to,
        email.campaign,
        ctx.kind,
        ctx.config.mode,
        r.result,
        r.detail,
        r.result === "dry-run" ? previewOf(email) : "",
      ],
    );
    return r;
  };
  if (email.category === "social") {
    return log({ result: "blocked", detail: "Social media individuals are never emailed." });
  }
  if (!hasRequiredFooter(email)) {
    return log({ result: "blocked", detail: "Missing identity footer or unsubscribe link." });
  }
  if (await isSuppressed(email.to)) {
    return log({ result: "blocked", detail: "Address is on the suppression list." });
  }
  if (ctx.config.mode === "dry-run" || !ctx.config.provider) {
    return log({ result: "dry-run", detail: "Dry-run: nothing was sent." });
  }
  try {
    const sent = await ctx.config.provider.send(email, ctx.config.from);
    return log({ result: "sent", detail: sent.id ? `Provider id ${sent.id}` : "Accepted by provider" });
  } catch (error) {
    return log({ result: "failed", detail: error instanceof Error ? error.message.slice(0, 200) : "Send failed" });
  }
}

function previewOf(email: PreparedEmail): string {
  const headers = Object.entries(email.headers).map(([k, v]) => `${k}: ${v}`).join("\n");
  return `To: ${email.to}\nSubject: ${email.subject}\n${headers}\n\n${email.text}`.slice(0, 6000);
}

export function unsubscribeUrls(base: string, token: string) {
  return {
    unsubscribeUrl: `${base}/unsubscribe/${token}`,
    oneClickUrl: `${base}/api/unsubscribe/${token}`,
  };
}

async function sentToday(mode: MailMode): Promise<number> {
  const rows = await sql<{ n: string }>(
    `select count(*) as n from send_log
     where kind = 'campaign' and mode = $1 and result in ('sent', 'dry-run')
       and created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'`,
    [mode],
  );
  return Number(rows[0].n);
}

export type CapStatus = { perRun: number; perDay: number; sentToday: number; remainingToday: number };

export async function capStatus(mode: MailMode): Promise<CapStatus> {
  const used = await sentToday(mode);
  return {
    perRun: LIMITS.maxPerRun,
    perDay: LIMITS.maxPerDay,
    sentToday: used,
    remainingToday: Math.max(0, LIMITS.maxPerDay - used),
  };
}

function baseUrlFor(config: MailConfig, requestOrigin: string): string {
  return config.publicBaseUrl ?? requestOrigin;
}

export type RecipientPreview = {
  eligible: { id: number; name: string; email: string }[];
  excluded: { id: number; name: string; reason: string }[];
};

export async function previewRecipients(campaign: CampaignKey, ids: number[]): Promise<RecipientPreview> {
  const contacts = await getContactsByIds(ids);
  const suppressed = await suppressedSet(contacts.map((c) => c.contact).filter(isValidEmail));
  const eligible: RecipientPreview["eligible"] = [];
  const excluded: RecipientPreview["excluded"] = [];
  for (const c of contacts) {
    const verdict = evaluateEligibility(c, campaign, suppressed.has(normaliseEmail(c.contact)));
    if (verdict.ok) eligible.push({ id: c.id, name: c.name, email: c.contact });
    else excluded.push({ id: c.id, name: c.name, reason: verdict.reason });
  }
  return { eligible, excluded };
}

export async function startRun(input: {
  campaign: CampaignKey;
  ids: number[];
  subject: string;
  body: string;
  requestOrigin: string;
}): Promise<{ runId: number; total: number; mode: MailMode }> {
  assertCampaignContent(input.campaign, input.subject, input.body);
  const config = getMailConfig();
  const ids = [...new Set(input.ids)];
  if (ids.length === 0) throw new RuleError("Select at least one contact.");
  if (ids.length > LIMITS.maxPerRun) {
    throw new RuleError(`A single campaign run is limited to ${LIMITS.maxPerRun} contacts. Select fewer.`);
  }
  const preview = await previewRecipients(input.campaign, ids);
  if (preview.eligible.length === 0) throw new RuleError("None of the selected contacts can be emailed.");
  const caps = await capStatus(config.mode);
  if (preview.eligible.length > caps.remainingToday) {
    throw new RuleError(
      `The daily limit is ${caps.perDay} emails and ${caps.sentToday} have already been used today. ${caps.remainingToday} remain.`,
    );
  }
  const run = await sql<{ id: string }>(
    `insert into send_runs (campaign, subject, body, mode, base_url, total)
     values ($1, $2, $3, $4, $5, $6) returning id`,
    [input.campaign, input.subject.trim(), input.body.trim(), config.mode, baseUrlFor(config, input.requestOrigin), preview.eligible.length],
  );
  const runId = Number(run[0].id);
  for (const r of preview.eligible) {
    await sql("insert into send_queue (run_id, contact_id, email) values ($1, $2, $3)", [runId, r.id, normaliseEmail(r.email)]);
  }
  return { runId, total: preview.eligible.length, mode: config.mode };
}

export type RunProgress = {
  runId: number;
  status: "running" | "done" | "cancelled";
  total: number;
  done: number;
  sent: number;
  dryRun: number;
  failed: number;
  skipped: number;
  mode: MailMode;
  waitMs: number;
  message: string;
};

export async function runProgress(runId: number, extra: Partial<RunProgress> = {}): Promise<RunProgress> {
  const runs = await sql<{ status: RunProgress["status"]; total: number; mode: MailMode }>(
    "select status, total, mode from send_runs where id = $1",
    [runId],
  );
  if (!runs[0]) throw new RuleError("Run not found.");
  const counts = await sql<{ state: string; n: string }>(
    "select state, count(*) as n from send_queue where run_id = $1 group by state",
    [runId],
  );
  const n = (s: string) => Number(counts.find((c) => c.state === s)?.n ?? 0);
  const done = n("sent") + n("dry-run") + n("failed") + n("skipped");
  return {
    runId,
    status: runs[0].status,
    total: runs[0].total,
    mode: runs[0].mode,
    done,
    sent: n("sent"),
    dryRun: n("dry-run"),
    failed: n("failed"),
    skipped: n("skipped"),
    waitMs: 0,
    message: "",
    ...extra,
  };
}

/** Sends the next small batch of a run. The server enforces the delay between batches. */
export async function stepRun(runId: number): Promise<RunProgress> {
  const runs = await sql<{ campaign: CampaignKey; subject: string; body: string; mode: MailMode; base_url: string; status: string }>(
    "select campaign, subject, body, mode, base_url, status from send_runs where id = $1",
    [runId],
  );
  const run = runs[0];
  if (!run) throw new RuleError("Run not found.");
  if (run.status !== "running") return runProgress(runId);

  const pacing = sendPacing(run.mode);
  const gate = await sql<{ id: string }>(
    `update send_runs set last_step_at = now()
     where id = $1 and (last_step_at is null or last_step_at < now() - ($2::int * interval '1 millisecond'))
     returning id`,
    [runId, pacing.delayMs],
  );
  if (gate.length === 0) {
    const gap = await sql<{ left: string }>(
      `select greatest(0, $2::int - extract(epoch from (now() - last_step_at)) * 1000) as left from send_runs where id = $1`,
      [runId, pacing.delayMs],
    );
    const left = Math.max(1, Math.ceil(Number(gap[0]?.left ?? pacing.delayMs)));
    return runProgress(runId, { waitMs: left, message: "Waiting before the next send." });
  }

  const config = getMailConfig();
  if (config.mode !== run.mode) {
    await sql("update send_runs set status = 'cancelled' where id = $1", [runId]);
    await sql(
      "update send_queue set state = 'skipped', detail = 'Run cancelled: sending mode changed', updated_at = now() where run_id = $1 and state = 'queued'",
      [runId],
    );
    return runProgress(runId, { message: "Run cancelled because the sending mode changed." });
  }

  const claimed = await sql<{ id: string; contact_id: string; email: string }>(
    `update send_queue set state = 'sending', updated_at = now()
     where id in (select id from send_queue where run_id = $1 and state = 'queued' order by id limit $2 for update skip locked)
     returning id, contact_id, email`,
    [runId, pacing.batchSize],
  );

  const secret = await getTokenSecret();
  let capHit = false;
  for (const item of claimed) {
    const settle = (state: string, detail: string) =>
      sql("update send_queue set state = $2, detail = $3, updated_at = now() where id = $1", [item.id, state, detail]);
    if (capHit || (await capStatus(run.mode)).remainingToday <= 0) {
      capHit = true;
      await settle("skipped", "Daily send limit reached");
      continue;
    }
    const contacts = await getContactsByIds([Number(item.contact_id)]);
    const contact: Contact | undefined = contacts[0];
    if (!contact) {
      await settle("skipped", "Contact no longer exists");
      continue;
    }
    const verdict = evaluateEligibility(contact, run.campaign, await isSuppressed(contact.contact));
    if (!verdict.ok) {
      await settle("skipped", verdict.reason);
      continue;
    }
    let prepared: PreparedEmail;
    try {
      const token = signToken({ e: normaliseEmail(contact.contact), c: Number(contact.id) }, secret);
      prepared = composeEmail({
        campaign: run.campaign,
        category: contact.category,
        subject: run.subject,
        body: run.body,
        to: normaliseEmail(contact.contact),
        name: contact.name,
        ...unsubscribeUrls(run.base_url, token),
      });
    } catch (error) {
      await settle("failed", error instanceof Error ? error.message : "Could not prepare email");
      continue;
    }
    const outcome = await deliver(prepared, { kind: "campaign", runId, contactId: Number(contact.id), config });
    if (outcome.result === "sent") {
      await sql("update contacts set status = 'emailed', last_emailed_at = now(), updated_at = now() where id = $1", [contact.id]);
      await settle("sent", outcome.detail);
    } else if (outcome.result === "dry-run") {
      await settle("dry-run", outcome.detail);
    } else if (outcome.result === "blocked") {
      await settle("skipped", outcome.detail);
    } else {
      await settle("failed", outcome.detail);
    }
  }

  const remaining = await sql<{ n: string }>(
    "select count(*) as n from send_queue where run_id = $1 and state in ('queued', 'sending')",
    [runId],
  );
  if (Number(remaining[0].n) === 0) await sql("update send_runs set status = 'done' where id = $1", [runId]);
  return runProgress(runId, {
    waitMs: pacing.delayMs,
    message: capHit ? "Daily send limit reached; remaining contacts were skipped." : "",
  });
}

export async function sendTestEmail(input: {
  campaign: CampaignKey;
  subject: string;
  body: string;
  to: string;
  requestOrigin: string;
}): Promise<DeliveryResult & { mode: MailMode }> {
  assertCampaignContent(input.campaign, input.subject, input.body);
  const config = getMailConfig();
  const to = normaliseEmail(input.to);
  if (!isValidEmail(to)) throw new RuleError("Your Cursor account has no usable email address.");
  if (config.mode === "live" && to !== OWNER_EMAIL) throw new RuleError("Test emails go only to the owner.");
  const used = await sql<{ n: string }>(
    `select count(*) as n from send_log where kind = 'test' and created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'`,
  );
  if (Number(used[0].n) >= LIMITS.maxTestsPerDay) {
    throw new RuleError(`Test emails are limited to ${LIMITS.maxTestsPerDay} a day.`);
  }
  const token = signToken({ e: to, c: 0, t: 1 }, await getTokenSecret());
  const prepared = composeEmail({
    campaign: input.campaign,
    category: CAMPAIGN_CATEGORY[input.campaign],
    subject: `[Test] ${input.subject}`,
    body: input.body,
    to,
    name: "Example Organisation",
    ...unsubscribeUrls(baseUrlFor(config, input.requestOrigin), token),
  });
  const outcome = await deliver(prepared, { kind: "test", runId: null, contactId: null, config });
  return { ...outcome, mode: config.mode };
}

export function renderPreview(input: {
  campaign: CampaignKey;
  subject: string;
  body: string;
  name?: string;
}): PreparedEmail {
  return composeEmail({
    campaign: input.campaign,
    category: CAMPAIGN_CATEGORY[input.campaign],
    subject: input.subject,
    body: input.body,
    to: "recipient@example.org",
    name: input.name?.trim() || "Example Organisation",
    unsubscribeUrl: "https://example.org/unsubscribe/preview-token",
    oneClickUrl: "https://example.org/api/unsubscribe/preview-token",
  });
}
