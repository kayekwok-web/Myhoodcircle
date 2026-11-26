import { NextResponse } from "next/server";
import { getSessionUser, type SessionUser } from "@/lib/auth";
import { requireCursorEmailMatch } from "@/lib/cursor-viewer";
import { emailRateKey, isRateLimited } from "@/lib/rate-limit";

/**
 * Account write routes: the caller must be signed in, still be the Cursor
 * identity the account is bound to, and stay under the per-email rate limit.
 * Handlers then act only on the returned user's own id.
 */
export async function guardAccountWrite(
  request: Request,
  action: string,
  limit: number,
  windowMs = 60_000,
): Promise<{ user: SessionUser } | { response: NextResponse }> {
  const user = await getSessionUser();
  if (!user) {
    return { response: NextResponse.json({ error: "Please sign in first." }, { status: 401 }) };
  }
  const match = await requireCursorEmailMatch(request, user.email);
  if (!match.ok) {
    return { response: NextResponse.json({ error: match.error }, { status: 403 }) };
  }
  if (isRateLimited(emailRateKey(action, user.email), limit, windowMs)) {
    return {
      response: NextResponse.json(
        { error: "Too many attempts. Try again in a minute." },
        { status: 429 },
      ),
    };
  }
  return { user };
}
