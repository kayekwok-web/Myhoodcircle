import { activityChangeEmail, type MailContext } from "./mail-templates.ts";
import type { Db } from "./db-port.ts";

/**
 * Tells everyone who saved (hearted) an activity that it changed or was cancelled.
 * In-app notifications are written in one statement. Cancellations are also
 * emailed, through the queue (never sent here), one row per saver.
 */

export async function countSavers(db: Db, activityId: string): Promise<number> {
  const rows = await db.query<{ n: string }>(
    `select count(*)::text as n from activity_likes where activity_id = $1`,
    [activityId],
  );
  return Number(rows[0]?.n ?? 0);
}

export async function notifySavers(
  db: Db,
  input: {
    activityId: string;
    slug: string;
    title: string;
    cancelled: boolean;
    changes: string[];
    actorUserId: string;
    ctx: MailContext;
    now?: Date;
  },
): Promise<{ notified: number; emailed: number }> {
  const summary = input.cancelled
    ? "This activity was cancelled by the organiser."
    : `The organiser changed ${input.changes.join(" and ")}.`;
  const inserted = await db.query<{ user_id: string }>(
    `insert into activity_notifications (user_id, activity_id, activity_slug, activity_name, summary)
     select user_id, $1, $2, $3, $4 from activity_likes
     where activity_id = $1 and user_id <> $5
     returning user_id`,
    [input.activityId, input.slug, input.title, summary, input.actorUserId],
  );
  let emailed = 0;
  if (input.cancelled) {
    const mail = activityChangeEmail(
      {
        title: input.title,
        cancelled: true,
        changes: [],
        activityUrl: `${input.ctx.baseUrl}/activities/${input.slug}`,
      },
      input.ctx,
    );
    const queued = await db.query<{ id: number }>(
      `insert into email_queue
         (kind, to_email, to_user_id, subject, text_body, html_body, payload, dedupe_key, priority, next_attempt_at)
       select 'activity_cancelled', u.email, u.id, $2, $3, $4,
              jsonb_build_object('activityId', $1::text), 'cancel:' || $1::text || ':' || u.id::text, 4, $5
       from activity_likes l
       join users u on u.id = l.user_id
       where l.activity_id = $1 and l.user_id <> $6
         and not exists (select 1 from email_address_status s where s.email = lower(u.email))
       on conflict (dedupe_key) do nothing
       returning id`,
      [input.activityId, mail.subject, mail.text, mail.html, input.now ?? new Date(), input.actorUserId],
    );
    emailed = queued.length;
  }
  return { notified: inserted.length, emailed };
}
