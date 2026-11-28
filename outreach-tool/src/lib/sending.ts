import { sql } from "./db.ts";
import {
  assertCampaignContent,
  evaluateEligibility,
  isValidEmail,
  normaliseEmail,
  RuleError,
  usesPlaceholder,
} from "./campaign-rules.ts";
import { EXAMPLE_GOV_EMAIL, LIMITS, OWNER_EMAIL, TEST_INBOX, sendPacing, type Category, type CampaignKey } from "./constants.ts";
import { getCampaign } from "./campaigns.ts";
import { getContactsByIds, type Contact } from "./contacts.ts";
import { govDomainBlocker } from "./email-domain.ts";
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

export async function previewRecipients(
  campaign: CampaignKey,
  ids: number[],
  template?: { subject: string; body: string },
): Promise<RecipientPreview> {
  const { category: target } = await getCampaign(campaign);
  const needsGovDomain = template ? usesPlaceholder(`${template.subject}\n${template.body}`, "gov_domain") : false;
  const contacts = await getContactsByIds(ids);
  const suppressed = await suppressedSet(contacts.map((c) => c.contact).filter(isValidEmail));
  const queued = await queuedContactIds();
  const eligible: RecipientPreview["eligible"] = [];
  const excluded: RecipientPreview["excluded"] = [];
  for (const c of contacts) {
    if (queued.has(Number(c.id))) {
      excluded.push({ id: c.id, name: c.name, reason: "Already waiting in the send queue." });
      continue;
    }
    const verdict = evaluateEligibility(c, target, suppressed.has(normaliseEmail(c.contact)));
    if (!verdict.ok) {
      excluded.push({ id: c.id, name: c.name, reason: verdict.reason });
      continue;
    }
    const blocker = needsGovDomain ? govDomainBlocker(c.contact) : null;
    if (blocker) excluded.push({ id: c.id, name: c.name, reason: blocker });
    else eligible.push({ id: c.id, name: c.name, email: c.contact });
  }
  return { eligible, excluded };
}

/** Contacts that already have an email waiting in a run that is still sending. */
async function queuedContactIds(): Promise<Set<number>> {
  const rows = await sql<{ contact_id: string }>(
    `select distinct q.contact_id from send_queue q join send_runs r on r.id = q.run_id
     where q.state in ('queued', 'sending') and r.status = 'running'`,
  );
  return new Set(rows.map((r) => Number(r.contact_id)));
}

async function pendingCount(mode?: MailMode): Promise<number> {
  const rows = await sql<{ n: string }>(
    `select count(*) as n from send_queue q join send_runs r on r.id = q.run_id
     where q.state in ('queued', 'sending') and r.status = 'running' and ($1::text is null or r.mode = $1)`,
    [mode ?? null],
  );
  return Number(rows[0].n);
}

export async function startRun(input: {
  campaign: CampaignKey;
  ids: number[];
  subject: string;
  body: string;
  requestOrigin: string;
  config?: MailConfig;
}): Promise<{ runId: number; total: number; mode: MailMode }> {
  const campaign = await getCampaign(input.campaign);
  assertCampaignContent(campaign.category, input.subject, input.body);
  const config = input.config ?? getMailConfig();
  const ids = [...new Set(input.ids)];
  if (ids.length === 0) throw new RuleError("Select at least one contact.");
  if (ids.length > LIMITS.maxPerRun) {
    throw new RuleError(`A single campaign run is limited to ${LIMITS.maxPerRun} contacts. Select fewer.`);
  }
  const preview = await previewRecipients(campaign.key, ids, { subject: input.subject, body: input.body });
  if (preview.eligible.length === 0) throw new RuleError("None of the selected contacts can be emailed.");
  const caps = await capStatus(config.mode);
  const waiting = await pendingCount(config.mode);
  const available = Math.max(0, caps.remainingToday - waiting);
  if (preview.eligible.length > available) {
    throw new RuleError(
      `The daily limit is ${caps.perDay} emails: ${caps.sentToday} already used today and ${waiting} still waiting in the send queue. ${available} remain.`,
    );
  }
  const run = await sql<{ id: string }>(
    `insert into send_runs (campaign, subject, body, mode, base_url, total)
     values ($1, $2, $3, $4, $5, $6) returning id`,
    [campaign.key, input.subject.trim(), input.body.trim(), config.mode, baseUrlFor(config, input.requestOrigin), preview.eligible.length],
  );
  const runId = Number(run[0].id);
  for (const r of preview.eligible) {
    await sql("insert into send_queue (run_id, contact_id, email) values ($1, $2, $3)", [runId, r.id, normaliseEmail(r.email)]);
  }
  return { runId, total: preview.eligible.length, mode: config.mode };
}

export type RunProgress = {
  runId: number;
  campaign: CampaignKey;
  campaignName: string;
  status: "running" | "done" | "cancelled";
  total: number;
  done: number;
  sent: number;
  dryRun: number;
  failed: number;
  skipped: number;
  mode: MailMode;
};

export async function runProgress(runId: number): Promise<RunProgress> {
  const runs = await sql<{ campaign: CampaignKey; campaign_name: string | null; status: RunProgress["status"]; total: number; mode: MailMode }>(
    `select r.campaign, c.name as campaign_name, r.status, r.total, r.mode
     from send_runs r left join campaigns c on c.key = r.campaign where r.id = $1`,
    [runId],
  );
  if (!runs[0]) throw new RuleError("Run not found.");
  const counts = await sql<{ state: string; n: string }>(
    "select state, count(*) as n from send_queue where run_id = $1 group by state",
    [runId],
  );
  const n = (s: string) => Number(counts.find((c) => c.state === s)?.n ?? 0);
  return {
    runId,
    campaign: runs[0].campaign,
    campaignName: runs[0].campaign_name ?? `Campaign ${runs[0].campaign}`,
    status: runs[0].status,
    total: runs[0].total,
    mode: runs[0].mode,
    done: n("sent") + n("dry-run") + n("failed") + n("skipped"),
    sent: n("sent"),
    dryRun: n("dry-run"),
    failed: n("failed"),
    skipped: n("skipped"),
  };
}

export type QueueProgress = {
  mode: MailMode;
  /** True while any running run still has an email waiting. */
  active: boolean;
  /** Emails still waiting across every running run. */
  queued: number;
  /** How long the page should wait before asking for the next step. */
  waitMs: number;
  message: string;
  /** Runs that are still going, plus runs from the last 24 hours, newest first. */
  runs: RunProgress[];
};

export async function queueStatus(
  options: { config?: MailConfig; waitMs?: number; message?: string } = {},
): Promise<QueueProgress> {
  const config = options.config ?? getMailConfig();
  await finishEmptyRuns();
  const ids = await sql<{ id: string }>(
    `select id from send_runs where status = 'running' or created_at > now() - interval '1 day' order by id desc limit 20`,
  );
  const runs = await Promise.all(ids.map((r) => runProgress(Number(r.id))));
  const queued = await pendingCount();
  return {
    mode: config.mode,
    active: queued > 0,
    queued,
    waitMs: options.waitMs ?? 0,
    message: options.message ?? "",
    runs,
  };
}

async function finishEmptyRuns(): Promise<void> {
  await sql(
    `update send_runs set status = 'done'
     where status = 'running'
       and not exists (select 1 from send_queue q where q.run_id = send_runs.id and q.state in ('queued', 'sending'))`,
  );
}

async function cancelRunsFromOtherMode(mode: MailMode): Promise<boolean> {
  const stale = await sql<{ id: string }>("select id from send_runs where status = 'running' and mode <> $1", [mode]);
  if (stale.length === 0) return false;
  await sql(
    `update send_queue set state = 'skipped', detail = 'Run cancelled: sending mode changed', updated_at = now()
     where state = 'queued' and run_id in (select id from send_runs where status = 'running' and mode <> $1)`,
    [mode],
  );
  await sql("update send_runs set status = 'cancelled' where status = 'running' and mode <> $1", [mode]);
  return true;
}

/**
 * Takes the single send slot for this mode. One slot is shared by every run, so
 * the gap holds however many campaigns are queued. The upsert is one atomic
 * statement: only one caller can move the stored time forward per gap.
 */
async function takeSendSlot(mode: MailMode, gapMs: number): Promise<{ ok: true } | { ok: false; waitMs: number }> {
  const key = `send_gate:${mode}`;
  const taken = await sql(
    `insert into app_settings (key, value) values ($1, now()::text)
     on conflict (key) do update set value = now()::text
     where app_settings.value::timestamptz <= now() - ($2::int * interval '1 millisecond')
     returning key`,
    [key, gapMs],
  );
  if (taken.length > 0) return { ok: true };
  const left = await sql<{ left: string }>(
    `select greatest(0, $2::int - extract(epoch from (now() - value::timestamptz)) * 1000) as left from app_settings where key = $1`,
    [key, gapMs],
  );
  return { ok: false, waitMs: Math.max(1, Math.ceil(Number(left[0]?.left ?? gapMs))) };
}

type ClaimedItem = { id: string; run_id: string; contact_id: string; email: string };
type RunTemplate = { campaign: CampaignKey; category: Category; subject: string; body: string; base_url: string };

/**
 * Sends the next email from the one queue shared by every running run, oldest
 * first, using the subject and body of the run that email belongs to. Live
 * mode sends one email per step with the configured gap; dry-run keeps small
 * quick batches. The page calls this in a loop.
 */
export async function stepQueue(options: { config?: MailConfig } = {}): Promise<QueueProgress> {
  const config = options.config ?? getMailConfig();
  const pacing = sendPacing(config.mode);

  await sql(
    `update send_queue set state = 'failed', detail = 'Interrupted before the result was recorded. Check the Send log before retrying.', updated_at = now()
     where state = 'sending' and updated_at < now() - interval '2 minutes'`,
  );

  if (await cancelRunsFromOtherMode(config.mode)) {
    return queueStatus({ config, message: "Runs started in a different sending mode were cancelled." });
  }

  if ((await capStatus(config.mode)).remainingToday <= 0) {
    await sql(
      `update send_queue set state = 'skipped', detail = 'Daily send limit reached', updated_at = now()
       where state = 'queued' and run_id in (select id from send_runs where status = 'running' and mode = $1)`,
      [config.mode],
    );
    return queueStatus({ config, message: "Daily send limit reached; remaining contacts were skipped." });
  }

  const waiting = await sql<{ n: string }>(
    `select count(*) as n from send_queue q join send_runs r on r.id = q.run_id
     where q.state = 'queued' and r.status = 'running' and r.mode = $1`,
    [config.mode],
  );
  if (Number(waiting[0].n) === 0) return queueStatus({ config });

  const slot = await takeSendSlot(config.mode, pacing.delayMs);
  if (!slot.ok) return queueStatus({ config, waitMs: slot.waitMs, message: "Waiting before the next send." });

  const claimed = (
    await sql<ClaimedItem>(
      `update send_queue set state = 'sending', updated_at = now()
       where id in (
         select q.id from send_queue q join send_runs r on r.id = q.run_id
         where q.state = 'queued' and r.status = 'running' and r.mode = $1
         order by q.id limit $2 for update of q skip locked)
       returning id, run_id, contact_id, email`,
      [config.mode, pacing.batchSize],
    )
  ).sort((a, b) => Number(a.id) - Number(b.id));

  const secret = await getTokenSecret();
  const templates = new Map<string, RunTemplate>();
  let capHit = false;
  for (const item of claimed) {
    const settle = (state: string, detail: string) =>
      sql("update send_queue set state = $2, detail = $3, updated_at = now() where id = $1", [item.id, state, detail]);
    let run = templates.get(item.run_id);
    if (!run) {
      const rows = await sql<RunTemplate>(
        `select r.campaign, c.category, r.subject, r.body, r.base_url
         from send_runs r join campaigns c on c.key = r.campaign where r.id = $1`,
        [item.run_id],
      );
      run = rows[0];
      templates.set(item.run_id, run);
    }
    if (capHit || (await capStatus(config.mode)).remainingToday <= 0) {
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
    const verdict = evaluateEligibility(contact, run.category, await isSuppressed(contact.contact));
    if (!verdict.ok) {
      await settle("skipped", verdict.reason);
      continue;
    }
    const blocker = usesPlaceholder(`${run.subject}\n${run.body}`, "gov_domain") ? govDomainBlocker(contact.contact) : null;
    if (blocker) {
      await settle("skipped", blocker);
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
    const outcome = await deliver(prepared, { kind: "campaign", runId: Number(item.run_id), contactId: Number(contact.id), config });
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

  return queueStatus({
    config,
    waitMs: pacing.delayMs,
    message: capHit ? "Daily send limit reached; remaining contacts will be skipped." : "",
  });
}

export async function sendTestEmail(input: {
  campaign: CampaignKey;
  subject: string;
  body: string;
  to: string;
  requestOrigin: string;
}): Promise<DeliveryResult & { mode: MailMode }> {
  const campaign = await getCampaign(input.campaign);
  assertCampaignContent(campaign.category, input.subject, input.body);
  const config = getMailConfig();
  const to = normaliseEmail(input.to);
  if (!isValidEmail(to)) throw new RuleError("Your Cursor account has no usable email address.");
  if (config.mode === "live" && to !== OWNER_EMAIL && to !== TEST_INBOX) {
    throw new RuleError("Test emails go only to the owner or the test inbox.");
  }
  const used = await sql<{ n: string }>(
    `select count(*) as n from send_log where kind = 'test' and created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'`,
  );
  if (Number(used[0].n) >= LIMITS.maxTestsPerDay) {
    throw new RuleError(`Test emails are limited to ${LIMITS.maxTestsPerDay} a day.`);
  }
  const token = signToken({ e: to, c: 0, t: 1 }, await getTokenSecret());
  const prepared = composeEmail({
    campaign: campaign.key,
    category: campaign.category,
    subject: `[Test] ${input.subject}`,
    body: input.body,
    to,
    name: "Example Organisation",
    domainEmail: EXAMPLE_GOV_EMAIL,
    ...unsubscribeUrls(baseUrlFor(config, input.requestOrigin), token),
  });
  const outcome = await deliver(prepared, { kind: "test", runId: null, contactId: null, config });
  return { ...outcome, mode: config.mode };
}

export async function renderPreview(input: {
  campaign: CampaignKey;
  subject: string;
  body: string;
  name?: string;
  to?: string;
}): Promise<PreparedEmail> {
  const campaign = await getCampaign(input.campaign);
  return composeEmail({
    campaign: campaign.key,
    category: campaign.category,
    subject: input.subject,
    body: input.body,
    to: input.to ?? "recipient@example.org",
    name: input.name?.trim() || "Example Organisation",
    domainEmail: input.to ? undefined : EXAMPLE_GOV_EMAIL,
    unsubscribeUrl: "https://example.org/unsubscribe/preview-token",
    oneClickUrl: "https://example.org/api/unsubscribe/preview-token",
  });
}
