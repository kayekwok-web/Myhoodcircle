import "server-only";
import { sql } from "@/lib/db";

export async function setActivityLike(
  userId: string,
  activityId: string,
  liked: boolean,
): Promise<void> {
  const id = activityId.trim();
  if (!id || id.length > 120) throw new Error("Invalid activity.");
  if (liked) {
    await sql(
      `insert into activity_likes (user_id, activity_id)
       values ($1, $2)
       on conflict (user_id, activity_id) do nothing`,
      [userId, id],
    );
    return;
  }
  await sql(
    `delete from activity_likes where user_id = $1 and activity_id = $2`,
    [userId, id],
  );
}

export async function listLikedActivityIds(userId: string): Promise<string[]> {
  const rows = await sql<{ activity_id: string }>(
    `select activity_id from activity_likes where user_id = $1 order by created_at desc`,
    [userId],
  );
  return rows.map((r) => r.activity_id);
}

export async function listLikerUserIds(activityId: string): Promise<string[]> {
  const rows = await sql<{ user_id: string }>(
    `select user_id from activity_likes where activity_id = $1`,
    [activityId],
  );
  return rows.map((r) => r.user_id);
}
