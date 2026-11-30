import { appDb } from "@/lib/app-db";
import { htmlPage } from "@/lib/html-page";
import { linkSecret } from "@/lib/mail-config";
import { escapeHtml } from "@/lib/mail-templates";
import { markProfileVerified } from "@/lib/organiser-profiles";
import { verifyToken } from "@/lib/signed-token";

type Ctx = { params: Promise<{ token: string }> };

async function resolve(ctx: Ctx): Promise<{ id: string; name: string } | null> {
  const { token } = await ctx.params;
  const payload = verifyToken(token, linkSecret());
  if (!payload || (payload.p !== "yearly" && payload.p !== "unhide")) return null;
  const rows = await appDb.query<{ id: string; organiser_name: string }>(
    `select id, organiser_name from organiser_profiles where id = $1 and not is_default`,
    [payload.s],
  );
  return rows[0] ? { id: rows[0].id, name: rows[0].organiser_name } : null;
}

const INVALID = () =>
  htmlPage(
    "This link has expired",
    `<p>Please sign in to My Hood Circle and ask for a new confirmation email.</p>`,
    404,
  );

/** The confirm button is a POST so that mail scanners following links can't verify for you. */
export async function GET(_request: Request, ctx: Ctx) {
  const profile = await resolve(ctx);
  if (!profile) return INVALID();
  return htmlPage(
    "Confirm your organiser profile",
    `<p>Do you still work for <strong>${escapeHtml(profile.name)}</strong>?</p>
<form method="post"><button type="submit">Yes, I still work here</button></form>`,
  );
}

export async function POST(_request: Request, ctx: Ctx) {
  const profile = await resolve(ctx);
  if (!profile) return INVALID();
  await markProfileVerified(appDb, profile.id);
  return htmlPage(
    "Thank you",
    `<p>${escapeHtml(profile.name)} is confirmed and visible again.</p>
<p><a class="btn" href="/account/schedule">Open My Schedule</a></p>`,
  );
}
