import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { listOwnUnlinkedActivities, listOwnUnlinkedCoupons } from "@/lib/coupon-links";
import { requireCursorPerson } from "@/lib/cursor-viewer";

export async function GET(request: Request) {
  const empty = { activities: [], coupons: [] };
  try {
    const cursor = await requireCursorPerson(request);
    if (!cursor.ok) return NextResponse.json(empty, { status: 403 });
    const user = await getSessionUser();
    return NextResponse.json(
      {
        activities: user ? await listOwnUnlinkedActivities(user.id) : [],
        coupons: user ? await listOwnUnlinkedCoupons(user.id) : [],
      },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch {
    return NextResponse.json(empty, { status: 500 });
  }
}
