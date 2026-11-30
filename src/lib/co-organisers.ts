import type { Db } from "./db-port.ts";
import { coOrganiserInviteEmail, type MailContext } from "./mail-templates.ts";
import { enqueueEmail } from "./email-queue.ts";
import { isEmailVerifiedForUser } from "./organiser-profiles.ts";
import { signToken, verifyToken } from "./signed-token.ts";
import { isValidEmail, normaliseEmail } from "./webmail.ts";

/**
 * Co-organisers help run an activity. They act under their own account (the
 * one that owns the invited email). They can edit content and cancel, nothing else.
 */

export type ActivityRole = "owner" | "co_organiser";

export type CoOrganiserStatus = "pending" | "accepted" | "rejected";

export type CoOrganiser = {
  id: string;
  email: string;
  status: CoOrganiserStatus;
  createdAt: string;
};

export const CO_ORGANISER_CAN = {
  editContent: true,
  cancel: true,
  delete: false,
  changeOrganiserProfile: false,
  invite: false,
  touchCoupons: false,
} as const;

export function canDo(role: ActivityRole | null, action: keyof typeof CO_ORGANISER_CAN): boolean {
  if (role === "owner") return true;
  if (role === "co_organiser") return CO_ORGANISER_CAN[action];
  return false;
}

export async function activityRole(db: Db, activityId: string, userId: string): Promise<ActivityRole | null> {
  const rows = await db.query<{ role: ActivityRole }>(
    `select 'owner' as role from user_activities where id::text = $1 and owner_user_id = $2
     union all
     select 'co_organiser' from activity_co_organisers
       where activity_id::text = $1 and user_id = $2 and status = 'accepted'
     limit 1`,
    [activityId, userId],
  );
  return rows[0]?.role ?? null;
}

export async function listCoOrganisers(db: Db, activityId: string): Promise<CoOrganiser[]> {
  const rows = await db.query<{ id: string; invited_email: string; status: CoOrganiserStatus; created_at: string }>(
    `select id, invited_email, status, created_at from activity_co_organisers
     where activity_id::text = $1 order by created_at asc`,
    [activityId],
  );
  return rows.map((r) => ({ id: r.id, email: r.invited_email, status: r.status, createdAt: String(r.created_at) }));
}

export async function listCoOrganisedActivityIds(db: Db, userId: string): Promise<string[]> {
  const rows = await db.query<{ activity_id: string }>(
    `select activity_id from activity_co_organisers where user_id = $1 and status = 'accepted'`,
    [userId],
  );
  return rows.map((r) => r.activity_id);
}

export type InviteResult =
  | { ok: true; id: string; acceptUrl: string; hasAccount: boolean }
  | { ok: false; error: string };

export function inviteToken(inviteId: string, secret: string): string {
  return signToken({ p: "coorg", s: inviteId }, secret);
}

export function readInviteToken(token: string, secret: string): string | null {
  const payload = verifyToken(token, secret);
  return payload && payload.p === "coorg" ? payload.s : null;
}

/** Owner-only (the caller checks). Queues the invitation email. */
export async function inviteCoOrganiser(
  db: Db,
  input: {
    activityId: string;
    ownerUserId: string;
    inviterName: string;
    email: string;
    secret: string;
    ctx: MailContext;
  },
): Promise<InviteResult> {
  const email = normaliseEmail(input.email);
  if (!isValidEmail(email)) return { ok: false, error: "Enter a valid email address." };
  const activity = await db.query<{ name: string; owner_email: string }>(
    `select a.name, u.email as owner_email from user_activities a join users u on u.id = a.owner_user_id
     where a.id::text = $1 and a.owner_user_id = $2`,
    [input.activityId, input.ownerUserId],
  );
  if (!activity[0]) return { ok: false, error: "Activity not found." };
  if (normaliseEmail(activity[0].owner_email) === email) {
    return { ok: false, error: "You already own this activity." };
  }
  const existing = await db.query<{ id: string; status: string }>(
    `select id, status from activity_co_organisers where activity_id::text = $1 and invited_email = $2`,
    [input.activityId, email],
  );
  if (existing[0]?.status === "accepted") return { ok: false, error: "That person is already a co-organiser." };
  if (existing[0]?.status === "rejected") {
    await db.query(`update activity_co_organisers set status = 'pending', declined_at = null where id = $1`, [existing[0].id]);
  }

  const account = await db.query<{ id: string }>(
    `select id from users where lower(email) = $1
     union select user_id from account_verified_emails where email = $1 limit 1`,
    [email],
  );
  const rows = existing[0]
    ? existing
    : await db.query<{ id: string }>(
        `insert into activity_co_organisers (activity_id, invited_email, invited_by)
         values ($1, $2, $3) returning id`,
        [input.activityId, email, input.ownerUserId],
      );
  const id = rows[0].id;
  const acceptUrl = `${input.ctx.baseUrl}/invite/co-organiser/${inviteToken(id, input.secret)}`;
  const mail = coOrganiserInviteEmail(
    { inviterName: input.inviterName, activityTitle: activity[0].name || "an activity", acceptUrl, hasAccount: account.length > 0 },
    input.ctx,
  );
  await enqueueEmail(db, {
    kind: "coorg_invite",
    to: email,
    toUserId: account[0]?.id ?? null,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
    payload: { inviteId: id },
    dedupeKey: `coorg:${id}:${new Date().toISOString().slice(0, 13)}`,
    priority: 2,
  });
  return { ok: true, id, acceptUrl, hasAccount: account.length > 0 };
}

export type AcceptResult =
  | { ok: true; activityId: string; title: string }
  | { ok: false; error: string; needsEmail?: string };

/** The signed-in user takes the invitation only if they own the invited email. */
export async function acceptInvite(db: Db, inviteId: string, userId: string, now: Date = new Date()): Promise<AcceptResult> {
  const rows = await db.query<{ id: string; activity_id: string; invited_email: string; status: string; name: string; owner_user_id: string }>(
    `select c.id, c.activity_id, c.invited_email, c.status, a.name, a.owner_user_id
     from activity_co_organisers c join user_activities a on a.id = c.activity_id
     where c.id::text = $1`,
    [inviteId],
  );
  const invite = rows[0];
  if (!invite) return { ok: false, error: "This invitation is no longer valid." };
  if (invite.owner_user_id === userId) return { ok: false, error: "You already own this activity." };
  if (invite.status === "rejected") {
    return { ok: false, error: "This invitation was declined. Ask the organiser to send a new one." };
  }
  if (!(await ownsInvitedEmail(db, userId, invite.invited_email))) {
    return {
      ok: false,
      error: "This invitation was sent to a different email address.",
      needsEmail: invite.invited_email,
    };
  }
  if (invite.status !== "accepted") {
    await db.query(
      `update activity_co_organisers set user_id = $2, status = 'accepted', accepted_at = $3 where id = $1`,
      [invite.id, userId, now],
    );
  }
  return { ok: true, activityId: invite.activity_id, title: invite.name };
}

async function ownsInvitedEmail(db: Db, userId: string, invitedEmail: string): Promise<boolean> {
  const own = await db.query<{ email: string }>(`select email from users where id = $1`, [userId]);
  if (own[0] !== undefined && normaliseEmail(own[0].email) === invitedEmail) return true;
  return isEmailVerifiedForUser(db, userId, invitedEmail);
}

export type DeclineResult = { ok: true; title: string } | { ok: false; error: string; needsEmail?: string };

/** The invited person says no. The owner then sees "Rejected" and may invite again. */
export async function declineInvite(db: Db, inviteId: string, userId: string, now: Date = new Date()): Promise<DeclineResult> {
  const rows = await db.query<{ id: string; invited_email: string; status: string; name: string }>(
    `select c.id, c.invited_email, c.status, a.name
     from activity_co_organisers c join user_activities a on a.id = c.activity_id
     where c.id::text = $1`,
    [inviteId],
  );
  const invite = rows[0];
  if (!invite) return { ok: false, error: "This invitation is no longer valid." };
  if (invite.status === "accepted") return { ok: false, error: "You already accepted this invitation." };
  if (!(await ownsInvitedEmail(db, userId, invite.invited_email))) {
    return {
      ok: false,
      error: "This invitation was sent to a different email address.",
      needsEmail: invite.invited_email,
    };
  }
  if (invite.status !== "rejected") {
    await db.query(`update activity_co_organisers set status = 'rejected', declined_at = $2 where id = $1`, [invite.id, now]);
  }
  return { ok: true, title: invite.name };
}

export async function describeInvite(
  db: Db,
  inviteId: string,
): Promise<{ title: string; email: string; status: string; hasAccount: boolean } | null> {
  const rows = await db.query<{ name: string; invited_email: string; status: string }>(
    `select a.name, c.invited_email, c.status from activity_co_organisers c
     join user_activities a on a.id = c.activity_id where c.id::text = $1`,
    [inviteId],
  );
  if (!rows[0]) return null;
  const account = await db.query<{ id: string }>(
    `select id from users where lower(email) = $1 limit 1`,
    [rows[0].invited_email],
  );
  return { title: rows[0].name, email: rows[0].invited_email, status: rows[0].status, hasAccount: account.length > 0 };
}

/** Owner removes an invitation or a co-organiser. */
export async function removeCoOrganiser(db: Db, activityId: string, ownerUserId: string, coId: string): Promise<boolean> {
  const rows = await db.query<{ id: string }>(
    `delete from activity_co_organisers c using user_activities a
     where c.id::text = $3 and c.activity_id = a.id and a.id::text = $1 and a.owner_user_id = $2
     returning c.id`,
    [activityId, ownerUserId, coId],
  );
  return rows.length > 0;
}
