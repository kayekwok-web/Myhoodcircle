import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { listOwnCoupons } from "@/lib/coupon-links";
import { requireCursorEmailMatch } from "@/lib/cursor-viewer";
import { listCoOrganisedActivities, listOwnActivities } from "@/lib/user-activities";

/** The signed-in user's own and co-organised activities and own coupons, drafts included. */
export async function GET(request: Request) {
  const empty = { signedIn: false, activities: [], coOrganised: [], coupons: [] };
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json(empty, { headers: { "cache-control": "private, no-store" } });
    }
    const match = await requireCursorEmailMatch(request, user.email);
    if (!match.ok) return NextResponse.json(empty, { status: 403 });
    const [activities, coOrganised, coupons] = await Promise.all([
      listOwnActivities(user.id),
      listCoOrganisedActivities(user.id),
      listOwnCoupons(user.id),
    ]);
    return NextResponse.json(
      { signedIn: true, activities, coOrganised, coupons },
      { headers: { "cache-control": "private, no-store" } },
    );
  } catch {
    return NextResponse.json(empty, { status: 500 });
  }
}
