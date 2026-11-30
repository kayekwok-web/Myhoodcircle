import { createHash } from "node:crypto";
import type { CampaignConfig } from "./campaign-config.ts";
import type { Db } from "./db-port.ts";
import { enqueueEmail, type QueuedEmail, type SendGuard } from "./email-queue.ts";
import {
  hiddenProfileCopyEmail,
  unhideLinkEmail,
  yearlyCheckEmail,
  type MailContext,
} from "./mail-templates.ts";
import { signToken } from "./signed-token.ts";
import {
  addDays,
  campaignStart,
  campaignYearFor,
  earliestHide,
  isEligibleForFirstEmail,
  isEligibleProfile,
  isFirstEmailWindowOpen,
  isReminderDue,
  shouldHide,
  subtractMonths,
  unverifiedSinceFirstEmail,
  type ProfileFacts,
  type StateFacts,
} from "./verification-rules.ts";

const PAUSE_KEY = "verification_campaign_paused";
export const UNHIDE_LINK_VALID_DAYS = 7;

export async function isCampaignPaused(db: Db): Promise<boolean> {
  const rows = await db.query<{ value: unknown }>(`select value from app_settings where key = $1`, [PAUSE_KEY]);
  return rows[0]?.value === true;
}

/** Global admin switch: pauses the campaign emails and the hide job. */
export async function setCampaignPaused(db: Db, paused: boolean): Promise<void> {
  await db.query(
    `insert into app_settings (key, value) values ($1, $2::jsonb)
     on conflict (key) do update set value = excluded.value, updated_at = now()`,
    [PAUSE_KEY, JSON.stringify(paused)],
  );
}

export type Campaign = {
  id: number;
  year: number;
  startsOn: Date;
  earliestHideOn: Date;
};

/** Creates this year's campaign row if needed and refreshes it from current config. */
export async function ensureCampaign(db: Db, cfg: CampaignConfig, now: Date): Promise<Campaign> {
  const year = campaignYearFor(now, cfg);
  const startsOn = campaignStart(year, cfg);
  const hideOn = earliestHide(year, cfg);
  const rows = await db.query<{ id: number }>(
    `insert into verification_campaigns
       (year, starts_on, earliest_hide_on, eligible_after_months, reminder_after_days,
        hide_after_reminder_days, batch_size)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (year) do update set starts_on = excluded.starts_on,
       earliest_hide_on = excluded.earliest_hide_on,
       eligible_after_months = excluded.eligible_after_months,
       reminder_after_days = excluded.reminder_after_days,
       hide_after_reminder_days = excluded.hide_after_reminder_days,
       batch_size = excluded.batch_size
     returning id`,
    [
      year,
      startsOn,
      hideOn,
      cfg.eligibleAfterMonths,
      cfg.reminderAfterDays,
      cfg.hideAfterReminderDays,
      cfg.batchSize,
    ],
  );
  return { id: rows[0].id, year, startsOn, earliestHideOn: hideOn };
}

/**
 * Copies "sent" from the email queue onto campaign state. Deriving it from the
 * queue (rather than a send-time callback) means a crash can never lose it.
 */
export async function reconcileSent(db: Db, campaignId: number): Promise<void> {
  await db.query(
    `update verification_profile_state s set first_email_sent_at = q.sent_at
     from email_queue q
     where s.campaign_id = $1 and s.first_email_sent_at is null
       and q.kind = 'yearly_first' and q.status = 'sent'
       and (q.payload->>'campaignId')::int = s.campaign_id
       and (q.payload->>'profileId')::uuid = s.profile_id`,
    [campaignId],
  );
  await db.query(
    `update verification_profile_state s set reminder_sent_at = q.sent_at
     from email_queue q
     where s.campaign_id = $1 and s.reminder_sent_at is null
       and q.kind = 'yearly_reminder' and q.status = 'sent'
       and (q.payload->>'campaignId')::int = s.campaign_id
       and (q.payload->>'profileId')::uuid = s.profile_id`,
    [campaignId],
  );
}

type ProfileRow = {
  id: string;
  organiser_name: string;
  email: string;
  owner_user_id: string;
  status: "active" | "hidden";
  is_default: boolean;
  last_verified_at: Date | string | null;
  address_status?: string | null;
  first_email_sent_at?: Date | string | null;
};

const date = (value: Date | string | null | undefined): Date | null =>
  value === null || value === undefined ? null : new Date(value);

const facts = (row: ProfileRow): ProfileFacts => ({
  status: row.status,
  isDefault: row.is_default,
  lastVerifiedAt: date(row.last_verified_at),
});

export function verifyUrl(
  baseUrl: string,
  secret: string,
  input: { profileId: string; purpose: "yearly" | "unhide"; campaignId?: number },
  now: Date,
  validDays: number,
): string {
  const token = signToken(
    {
      p: input.purpose,
      s: input.profileId,
      c: input.campaignId === undefined ? undefined : String(input.campaignId),
      e: addDays(now, validDays).getTime(),
    },
    secret,
  );
  return `${baseUrl}/verify/profile/${token}`;
}

export type CampaignDeps = {
  cfg: CampaignConfig;
  ctx: MailContext;
  secret: string;
};

function unsubscribeUrl(deps: CampaignDeps, email: string): string {
  const token = signToken({ p: "unsub", s: email }, deps.secret);
  return `${deps.ctx.baseUrl}/unsubscribe/${token}`;
}

async function queueYearlyEmail(
  db: Db,
  deps: CampaignDeps,
  campaign: Campaign,
  row: ProfileRow,
  step: "first" | "reminder",
  now: Date,
): Promise<void> {
  const mail = yearlyCheckEmail(
    {
      organiserName: row.organiser_name,
      verifyUrl: verifyUrl(
        deps.ctx.baseUrl,
        deps.secret,
        { profileId: row.id, purpose: "yearly", campaignId: campaign.id },
        now,
        deps.cfg.linkValidDays,
      ),
      scheduleUrl: `${deps.ctx.baseUrl}/account/schedule`,
      reminder: step === "reminder",
      includePromotional: row.address_status !== "unsubscribed",
      unsubscribeUrl: unsubscribeUrl(deps, row.email),
    },
    deps.ctx,
  );
  const unsub = unsubscribeUrl(deps, row.email);
  await enqueueEmail(
    db,
    {
      kind: step === "first" ? "yearly_first" : "yearly_reminder",
      to: row.email,
      toUserId: row.owner_user_id,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      headers: {
        "List-Unsubscribe": `<${unsub}>`,
        "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
      },
      payload: { campaignId: campaign.id, profileId: row.id, step },
      dedupeKey: `yearly:${campaign.id}:${row.id}:${step}`,
      priority: 5,
    },
    now,
  );
}

/** Queues first emails for up to batchSize eligible profiles. Idempotent and resumable. */
export async function queueFirstEmails(
  db: Db,
  deps: CampaignDeps,
  campaign: Campaign,
  now: Date,
): Promise<number> {
  if (!isFirstEmailWindowOpen(campaign.year, deps.cfg, now)) return 0;
  const cutoff = subtractMonths(now, deps.cfg.eligibleAfterMonths);
  const rows = await db.query<ProfileRow>(
    `select p.id, p.organiser_name, p.email, p.owner_user_id, p.status, p.is_default,
            p.last_verified_at, a.status as address_status
     from organiser_profiles p
     left join email_address_status a on a.email = p.email
     where p.status = 'active' and not p.is_default and p.kind = 'government'
       and (p.last_verified_at is null or p.last_verified_at <= $1)
       and not exists (
         select 1 from verification_profile_state s
         where s.campaign_id = $2 and s.profile_id = p.id
       )
     order by p.id
     limit $3`,
    [cutoff, campaign.id, deps.cfg.batchSize],
  );
  let queued = 0;
  for (const row of rows) {
    if (!isEligibleForFirstEmail(facts(row), null, campaign.year, deps.cfg, now)) continue;
    // Enqueue first (deduplicated), then record it: a crash between the two
    // just repeats a no-op enqueue on the next run.
    await queueYearlyEmail(db, deps, campaign, row, "first", now);
    await db.query(
      `insert into verification_profile_state (campaign_id, profile_id, first_email_queued_at)
       values ($1, $2, $3) on conflict (campaign_id, profile_id) do nothing`,
      [campaign.id, row.id, now],
    );
    queued += 1;
  }
  return queued;
}

/** Queues the single reminder for profiles whose first email went out long enough ago. */
export async function queueReminders(
  db: Db,
  deps: CampaignDeps,
  campaign: Campaign,
  now: Date,
): Promise<number> {
  const cutoff = addDays(now, -deps.cfg.reminderAfterDays);
  const rows = await db.query<ProfileRow & Record<string, unknown>>(
    `select p.id, p.organiser_name, p.email, p.owner_user_id, p.status, p.is_default,
            p.last_verified_at, a.status as address_status, s.first_email_sent_at,
            s.reminder_queued_at, s.reminder_sent_at, s.verified_in_campaign_at,
            s.first_email_queued_at
     from verification_profile_state s
     join organiser_profiles p on p.id = s.profile_id
     left join email_address_status a on a.email = p.email
     where s.campaign_id = $1 and s.first_email_sent_at is not null
       and s.first_email_sent_at <= $2 and s.reminder_queued_at is null
       and s.verified_in_campaign_at is null and p.status = 'active' and not p.is_default and p.kind = 'government'
     order by s.profile_id
     limit $3`,
    [campaign.id, cutoff, deps.cfg.batchSize],
  );
  let queued = 0;
  for (const row of rows) {
    const state: StateFacts = {
      firstEmailQueuedAt: date(row.first_email_queued_at as Date | string | null),
      firstEmailSentAt: date(row.first_email_sent_at),
      reminderQueuedAt: date(row.reminder_queued_at as Date | string | null),
      reminderSentAt: date(row.reminder_sent_at as Date | string | null),
      verifiedInCampaignAt: date(row.verified_in_campaign_at as Date | string | null),
    };
    if (!isReminderDue(facts(row), state, deps.cfg, now)) {
      if (!unverifiedSinceFirstEmail(facts(row), state)) {
        // Verified since the first email: nothing to remind, and never selected again.
        await db.query(
          `update verification_profile_state set verified_in_campaign_at = coalesce(verified_in_campaign_at, $3)
           where campaign_id = $1 and profile_id = $2`,
          [campaign.id, row.id, now],
        );
      }
      continue;
    }
    await queueYearlyEmail(db, deps, campaign, row, "reminder", now);
    await db.query(
      `update verification_profile_state set reminder_queued_at = $3
       where campaign_id = $1 and profile_id = $2`,
      [campaign.id, row.id, now],
    );
    queued += 1;
  }
  return queued;
}

/** Hides unverified profiles that meet every rule. Pages by id so it always finishes. */
export async function runHideJob(
  db: Db,
  deps: CampaignDeps,
  campaign: Campaign,
  now: Date,
  maxProfiles: number = deps.cfg.batchSize,
): Promise<number> {
  if (await isCampaignPaused(db)) return 0;
  await reconcileSent(db, campaign.id);
  if (now.getTime() < campaign.earliestHideOn.getTime()) return 0;

  const reminderCutoff = addDays(now, -deps.cfg.hideAfterReminderDays);
  let after = "00000000-0000-0000-0000-000000000000";
  let hidden = 0;
  while (hidden < maxProfiles) {
    const rows = await db.query<
      ProfileRow & {
        reminder_sent_at: Date | string | null;
        reminder_queued_at: Date | string | null;
        verified_in_campaign_at: Date | string | null;
        first_email_queued_at: Date | string | null;
      }
    >(
      `select p.id, p.organiser_name, p.email, p.owner_user_id, p.status, p.is_default,
              p.last_verified_at, s.first_email_sent_at, s.reminder_sent_at,
              s.reminder_queued_at, s.verified_in_campaign_at, s.first_email_queued_at
       from verification_profile_state s
       join organiser_profiles p on p.id = s.profile_id
       where s.campaign_id = $1 and s.profile_id > $2
         and s.first_email_sent_at is not null and s.reminder_sent_at is not null
         and s.reminder_sent_at <= $3 and s.verified_in_campaign_at is null
         and p.status = 'active' and not p.is_default and p.kind = 'government'
       order by s.profile_id
       limit $4`,
      [campaign.id, after, reminderCutoff, deps.cfg.batchSize],
    );
    if (rows.length === 0) break;
    after = rows[rows.length - 1].id;
    const ids = rows
      .filter((row) =>
        shouldHide(
          facts(row),
          {
            firstEmailQueuedAt: date(row.first_email_queued_at),
            firstEmailSentAt: date(row.first_email_sent_at),
            reminderQueuedAt: date(row.reminder_queued_at),
            reminderSentAt: date(row.reminder_sent_at),
            verifiedInCampaignAt: date(row.verified_in_campaign_at),
          },
          campaign.year,
          deps.cfg,
          now,
          false,
        ),
      )
      .map((row) => row.id);
    if (ids.length > 0) {
      const done = await db.query<{ id: string }>(
        `update organiser_profiles set status = 'hidden', hidden_at = $2, updated_at = $2
         where id = any($1::uuid[]) and status = 'active' returning id`,
        [ids, now],
      );
      const hiddenIds = done.map((r) => r.id);
      await db.query(
        `update verification_profile_state set hidden_at = $3
         where campaign_id = $1 and profile_id = any($2::uuid[])`,
        [campaign.id, hiddenIds, now],
      );
      await db.query(
        `update user_coupons set paused_at = coalesce(paused_at, $2), payment_required = true
         where organiser_profile_id = any($1::uuid[])`,
        [hiddenIds, now],
      );
      hidden += hiddenIds.length;
    }
    if (rows.length < deps.cfg.batchSize) break;
  }
  return hidden;
}

/**
 * One email per co-organiser covering the profiles that are hidden now. Runs
 * only for profiles already hidden, and records itself per profile, so it can
 * never fire early and never repeats.
 */
export async function queueHiddenProfileNotices(
  db: Db,
  deps: CampaignDeps,
  now: Date,
): Promise<number> {
  const profiles = await db.query<{ id: string; organiser_name: string }>(
    `select id, organiser_name from organiser_profiles
     where status = 'hidden' and copy_notice_queued_at is null and hidden_at is not null
       and hidden_at <= $1
     order by id limit $2`,
    [now, deps.cfg.batchSize],
  );
  if (profiles.length === 0) return 0;
  const ids = profiles.map((p) => p.id);
  const names = new Map(profiles.map((p) => [p.id, p.organiser_name]));
  const pairs = await db.query<{
    user_id: string;
    email: string;
    profile_id: string;
  }>(
    `select distinct co.user_id, u.email, a.organiser_profile_id as profile_id
     from user_activities a
     join activity_co_organisers co on co.activity_id = a.id and co.status = 'accepted'
     join users u on u.id = co.user_id
     join organiser_profiles p on p.id = a.organiser_profile_id
     where a.organiser_profile_id = any($1::uuid[]) and co.user_id <> p.owner_user_id`,
    [ids],
  );
  const byUser = new Map<string, { email: string; profileIds: Set<string> }>();
  for (const pair of pairs) {
    const entry = byUser.get(pair.user_id) ?? { email: pair.email, profileIds: new Set<string>() };
    entry.profileIds.add(pair.profile_id);
    byUser.set(pair.user_id, entry);
  }
  let queued = 0;
  for (const [userId, entry] of byUser) {
    const profileIds = [...entry.profileIds].sort();
    const mail = hiddenProfileCopyEmail(
      {
        organiserNames: profileIds.map((id) => names.get(id) ?? "An organiser"),
        scheduleUrl: `${deps.ctx.baseUrl}/account/schedule`,
      },
      deps.ctx,
    );
    const digest = createHash("sha256").update(profileIds.join(",")).digest("hex").slice(0, 16);
    await enqueueEmail(
      db,
      {
        kind: "hidden_copy",
        to: entry.email,
        toUserId: userId,
        subject: mail.subject,
        text: mail.text,
        html: mail.html,
        payload: { profileIds },
        dedupeKey: `hidden-copy:${userId}:${digest}`,
        priority: 6,
      },
      now,
    );
    queued += 1;
  }
  await db.query(
    `update organiser_profiles set copy_notice_queued_at = $2 where id = any($1::uuid[])`,
    [ids, now],
  );
  return queued;
}

export type CampaignRunSummary = {
  paused: boolean;
  campaignYear: number;
  started: boolean;
  firstQueued: number;
  remindersQueued: number;
  hidden: number;
  noticesQueued: number;
};

/**
 * One resumable pass of the whole campaign. Call it as often as you like (for
 * example hourly). Every step is bounded by batchSize * maxBatches and keeps all
 * progress in the database, so a crash or a slow day just means the next pass
 * continues where the last one stopped.
 */
export async function runCampaign(
  db: Db,
  deps: CampaignDeps,
  now: Date,
  options: { maxBatches?: number; sleep?: (ms: number) => Promise<void>; pauseMs?: number } = {},
): Promise<CampaignRunSummary> {
  const campaign = await ensureCampaign(db, deps.cfg, now);
  const summary: CampaignRunSummary = {
    paused: await isCampaignPaused(db),
    campaignYear: campaign.year,
    started: now.getTime() >= campaign.startsOn.getTime(),
    firstQueued: 0,
    remindersQueued: 0,
    hidden: 0,
    noticesQueued: 0,
  };
  if (summary.paused) return summary;
  const maxBatches = options.maxBatches ?? 20;
  const sleep = options.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const pause = async () => {
    if ((options.pauseMs ?? 0) > 0) await sleep(options.pauseMs ?? 0);
  };

  await reconcileSent(db, campaign.id);
  if (summary.started) {
    for (let i = 0; i < maxBatches; i += 1) {
      const n = await queueFirstEmails(db, deps, campaign, now);
      summary.firstQueued += n;
      if (n < deps.cfg.batchSize) break;
      await pause();
    }
    for (let i = 0; i < maxBatches; i += 1) {
      const n = await queueReminders(db, deps, campaign, now);
      summary.remindersQueued += n;
      if (n < deps.cfg.batchSize) break;
      await pause();
    }
  }
  summary.hidden = await runHideJob(db, deps, campaign, now, deps.cfg.batchSize * maxBatches);
  for (let i = 0; i < maxBatches; i += 1) {
    const before = await db.query(
      `select 1 from organiser_profiles where status = 'hidden' and copy_notice_queued_at is null limit 1`,
    );
    if (before.length === 0) break;
    summary.noticesQueued += await queueHiddenProfileNotices(db, deps, now);
    await pause();
  }
  return summary;
}

/** Re-checks the campaign facts just before each email goes out. */
export function campaignSendGuard(db: Db, deps: CampaignDeps, now: () => Date): SendGuard {
  return async (email: QueuedEmail) => {
    const payload = email.payload as { profileId?: string; profileIds?: string[]; step?: string };
    if (email.kind === "yearly_first" || email.kind === "yearly_reminder") {
      if (await isCampaignPaused(db)) return { deferMs: 60 * 60 * 1000 };
      const rows = await db.query<{
        status: "active" | "hidden";
        is_default: boolean;
        last_verified_at: Date | string | null;
        first_email_sent_at: Date | string | null;
        verified_in_campaign_at: Date | string | null;
      }>(
        `select p.status, p.is_default, p.last_verified_at, s.first_email_sent_at, s.verified_in_campaign_at
         from organiser_profiles p
         left join verification_profile_state s
           on s.profile_id = p.id and s.campaign_id = $2
         where p.id = $1`,
        [payload.profileId, (email.payload as { campaignId?: number }).campaignId],
      );
      const row = rows[0];
      if (!row) return "profile no longer exists";
      const profile: ProfileFacts = {
        status: row.status,
        isDefault: row.is_default,
        lastVerifiedAt: date(row.last_verified_at),
      };
      if (email.kind === "yearly_first") {
        return isEligibleProfile(profile, deps.cfg, now()) ? null : "profile no longer eligible";
      }
      const state: StateFacts = {
        firstEmailQueuedAt: null,
        firstEmailSentAt: date(row.first_email_sent_at),
        reminderQueuedAt: null,
        reminderSentAt: null,
        verifiedInCampaignAt: date(row.verified_in_campaign_at),
      };
      return profile.status === "active" && unverifiedSinceFirstEmail(profile, state)
        ? null
        : "profile verified since the first email";
    }
    if (email.kind === "hidden_copy") {
      const rows = await db.query(
        `select 1 from organiser_profiles where id = any($1::uuid[]) and status = 'hidden' limit 1`,
        [payload.profileIds ?? []],
      );
      return rows.length > 0 ? null : "no profile is hidden any more";
    }
    return null;
  };
}

/** Email with a fresh link for the blocking "Please verify" dialog. */
export async function queueUnhideLink(
  db: Db,
  deps: CampaignDeps,
  profile: { id: string; organiserName: string; email: string; ownerUserId: string },
  now: Date,
): Promise<{ queued: boolean }> {
  const mail = unhideLinkEmail(
    {
      organiserName: profile.organiserName,
      verifyUrl: verifyUrl(
        deps.ctx.baseUrl,
        deps.secret,
        { profileId: profile.id, purpose: "unhide" },
        now,
        UNHIDE_LINK_VALID_DAYS,
      ),
    },
    deps.ctx,
  );
  // One link email per profile per hour, however often the button is pressed.
  const bucket = Math.floor(now.getTime() / (60 * 60 * 1000));
  const result = await enqueueEmail(
    db,
    {
      kind: "unhide_link",
      to: profile.email,
      toUserId: profile.ownerUserId,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      priority: 1,
      payload: { profileId: profile.id },
      dedupeKey: `unhide:${profile.id}:${bucket}`,
    },
    now,
  );
  return { queued: !result.duplicate };
}
