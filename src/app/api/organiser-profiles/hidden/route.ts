import { NextResponse } from "next/server";
import { appDb } from "@/lib/app-db";
import { getSessionUser } from "@/lib/auth";
import { listHiddenProfiles } from "@/lib/organiser-profiles";

/** Cheap check run on every page load: which of my profiles need verifying? */
export async function GET() {
  const user = await getSessionUser();
  const headers = { "cache-control": "private, no-store" };
  if (!user) return NextResponse.json({ hidden: [] }, { headers });
  return NextResponse.json({ hidden: await listHiddenProfiles(appDb, user.id) }, { headers });
}
