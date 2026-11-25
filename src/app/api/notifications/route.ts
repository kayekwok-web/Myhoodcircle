import { NextResponse } from "next/server";
import {
  countUnreadNotifications,
  listNotificationsForUser,
  markNotificationsRead,
} from "@/lib/activity-notifications";
import { getSessionUser, requireSignedInUser } from "@/lib/auth";
import { requireCursorEmailMatch } from "@/lib/cursor-viewer";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ notifications: [], unread: 0 });
    }
    const [notifications, unread] = await Promise.all([
      listNotificationsForUser(user.id),
      countUnreadNotifications(user.id),
    ]);
    return NextResponse.json({ notifications, unread });
  } catch {
    return NextResponse.json({ notifications: [], unread: 0 });
  }
}

export async function PATCH(request: Request) {
  try {
    const user = await requireSignedInUser();
    const match = await requireCursorEmailMatch(request, user.email);
    if (!match.ok) {
      return NextResponse.json({ error: match.error }, { status: 403 });
    }
    const body = (await request.json().catch(() => ({}))) as {
      ids?: string[];
      all?: boolean;
    };
    if (body.all) {
      await markNotificationsRead(user.id);
    } else if (body.ids?.length) {
      await markNotificationsRead(user.id, body.ids);
    } else {
      return NextResponse.json(
        { error: "Pass ids or all: true." },
        { status: 400 },
      );
    }
    const unread = await countUnreadNotifications(user.id);
    return NextResponse.json({ ok: true, unread });
  } catch {
    return NextResponse.json(
      { error: "Could not update notifications." },
      { status: 400 },
    );
  }
}
