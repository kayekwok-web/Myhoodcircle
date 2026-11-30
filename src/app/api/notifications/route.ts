import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { guardAccountWrite } from "@/lib/route-guard";

const NO_STORE = { "cache-control": "private, no-store" };

type Row = {
  id: string;
  activity_slug: string;
  activity_name: string;
  summary: string;
  read_at: string | null;
  created_at: string;
};

/** In-app notifications about activities the signed-in user saved. */
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ signedIn: false, notifications: [], unread: 0 }, { headers: NO_STORE });
  const rows = await sql<Row>(
    `select id, activity_slug, activity_name, summary, read_at::text as read_at, created_at::text as created_at
     from activity_notifications where user_id = $1 order by created_at desc limit 50`,
    [user.id],
  );
  return NextResponse.json(
    {
      signedIn: true,
      unread: rows.filter((r) => !r.read_at).length,
      notifications: rows.map((r) => ({
        id: r.id,
        slug: r.activity_slug,
        name: r.activity_name,
        summary: r.summary,
        read: Boolean(r.read_at),
        createdAt: r.created_at,
      })),
    },
    { headers: NO_STORE },
  );
}

/** Marks every notification as read. */
export async function POST(request: Request) {
  const guard = await guardAccountWrite(request, "notifications-read", 30);
  if ("response" in guard) return guard.response;
  await sql(`update activity_notifications set read_at = now() where user_id = $1 and read_at is null`, [
    guard.user.id,
  ]);
  return NextResponse.json({ ok: true });
}
