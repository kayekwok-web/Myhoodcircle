import "server-only";
import { sql } from "@/lib/db";
import { listLikerUserIds } from "@/lib/activity-likes";

export type ActivityNotification = {
  id: string;
  activityId: string;
  activitySlug: string;
  activityName: string;
  summary: string;
  readAt: string | null;
  createdAt: string;
};

type NotificationRow = {
  id: string;
  activity_id: string;
  activity_slug: string;
  activity_name: string;
  summary: string;
  read_at: string | null;
  created_at: string;
};

function mapRow(row: NotificationRow): ActivityNotification {
  return {
    id: row.id,
    activityId: row.activity_id,
    activitySlug: row.activity_slug,
    activityName: row.activity_name,
    summary: row.summary,
    readAt: row.read_at,
    createdAt: row.created_at,
  };
}

export async function notifyActivityLikers(input: {
  activityId: string;
  activitySlug: string;
  activityName: string;
  summary: string;
  excludeUserId?: string | null;
}): Promise<number> {
  const likers = await listLikerUserIds(input.activityId);
  const targets = likers.filter((id) => id !== input.excludeUserId);
  if (!targets.length) return 0;

  let created = 0;
  for (const userId of targets) {
    await sql(
      `insert into activity_notifications
        (user_id, activity_id, activity_slug, activity_name, summary)
       values ($1, $2, $3, $4, $5)`,
      [
        userId,
        input.activityId,
        input.activitySlug.slice(0, 200),
        input.activityName.slice(0, 300),
        input.summary.slice(0, 500),
      ],
    );
    created += 1;
  }
  return created;
}

export async function listNotificationsForUser(
  userId: string,
  limit = 40,
): Promise<ActivityNotification[]> {
  const rows = await sql<NotificationRow>(
    `select id, activity_id, activity_slug, activity_name, summary, read_at, created_at
     from activity_notifications
     where user_id = $1
     order by created_at desc
     limit $2`,
    [userId, Math.min(Math.max(limit, 1), 100)],
  );
  return rows.map(mapRow);
}

export async function countUnreadNotifications(userId: string): Promise<number> {
  const rows = await sql<{ count: string }>(
    `select count(*)::text as count
     from activity_notifications
     where user_id = $1 and read_at is null`,
    [userId],
  );
  return Number(rows[0]?.count ?? 0);
}

export async function markNotificationsRead(
  userId: string,
  ids?: string[],
): Promise<void> {
  if (ids?.length) {
    for (const id of ids) {
      await sql(
        `update activity_notifications
         set read_at = coalesce(read_at, now())
         where user_id = $1 and id = $2`,
        [userId, id],
      );
    }
    return;
  }
  await sql(
    `update activity_notifications
     set read_at = coalesce(read_at, now())
     where user_id = $1 and read_at is null`,
    [userId],
  );
}
