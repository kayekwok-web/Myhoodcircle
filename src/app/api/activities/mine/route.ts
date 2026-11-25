import { NextResponse } from "next/server";
import { requireSignedInUser } from "@/lib/auth";
import { requireCursorEmailMatch } from "@/lib/cursor-viewer";
import { listOwnedUserActivities } from "@/lib/user-activities";

export async function GET(request: Request) {
  try {
    const user = await requireSignedInUser();
    const match = await requireCursorEmailMatch(request, user.email);
    if (!match.ok) {
      return NextResponse.json({ error: match.error }, { status: 403 });
    }
    const activities = await listOwnedUserActivities(user.id);
    return NextResponse.json({ activities });
  } catch {
    return NextResponse.json(
      { error: "Could not load your activities.", activities: [] },
      { status: 400 },
    );
  }
}
