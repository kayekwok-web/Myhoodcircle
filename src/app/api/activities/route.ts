import { NextResponse } from "next/server";
import { requireCursorPerson } from "@/lib/cursor-viewer";
import { listPublishedUserActivities } from "@/lib/user-activities";

export async function GET(request: Request) {
  try {
    const cursor = await requireCursorPerson(request);
    if (!cursor.ok) {
      return NextResponse.json(
        { error: "Could not load activities.", activities: [] },
        { status: 403 },
      );
    }
    const activities = await listPublishedUserActivities();
    return NextResponse.json({ activities });
  } catch {
    return NextResponse.json(
      { error: "Could not load activities.", activities: [] },
      { status: 500 },
    );
  }
}
