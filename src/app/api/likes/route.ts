import { NextResponse } from "next/server";
import { appDb } from "@/lib/app-db";
import { getSessionUser } from "@/lib/auth";
import { guardAccountWrite } from "@/lib/route-guard";

const NO_STORE = { "cache-control": "private, no-store" };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Activities the signed-in user has saved, so hearts follow them across devices. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ signedIn: false, activityIds: [] }, { headers: NO_STORE });
  const rows = await appDb.query<{ activity_id: string }>(
    `select activity_id from activity_likes where user_id = $1`,
    [user.id],
  );
  return NextResponse.json({ signedIn: true, activityIds: rows.map((r) => r.activity_id) }, { headers: NO_STORE });
}

/** Save or unsave activities: { add?: string[], remove?: string[] }. Only user-posted activities can be saved on the server. */
export async function POST(request: Request) {
  const guard = await guardAccountWrite(request, "likes", 120);
  if ("response" in guard) return guard.response;
  const body = (await request.json().catch(() => null)) as { add?: unknown; remove?: unknown } | null;
  const ids = (value: unknown) =>
    Array.isArray(value) ? [...new Set(value.filter((v): v is string => typeof v === "string" && UUID.test(v)))].slice(0, 500) : [];
  const add = ids(body?.add);
  const remove = ids(body?.remove);
  if (add.length > 0) {
    await appDb.query(
      `insert into activity_likes (user_id, activity_id)
       select $1, a.id::text from user_activities a where a.id::text = any($2::text[]) and a.published
       on conflict do nothing`,
      [guard.user.id, add],
    );
  }
  if (remove.length > 0) {
    await appDb.query(`delete from activity_likes where user_id = $1 and activity_id = any($2::text[])`, [
      guard.user.id,
      remove,
    ]);
  }
  return NextResponse.json({ ok: true });
}
