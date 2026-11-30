import { appDb } from "@/lib/app-db";
import { markAddressUnsubscribed } from "@/lib/email-queue";
import { escapeHtml } from "@/lib/mail-templates";
import { htmlPage } from "@/lib/html-page";
import { linkSecret } from "@/lib/mail-config";
import { verifyToken } from "@/lib/signed-token";

type Ctx = { params: Promise<{ token: string }> };

async function emailFor(ctx: Ctx): Promise<string | null> {
  const { token } = await ctx.params;
  const payload = verifyToken(token, linkSecret());
  return payload?.p === "unsub" ? payload.s : null;
}

/** Shows a confirm button, so mail scanners that open links cannot unsubscribe anyone. */
export async function GET(_request: Request, ctx: Ctx) {
  const email = await emailFor(ctx);
  if (!email) return htmlPage("This link isn't valid", "<p>Please use the link in your latest email.</p>", 404);
  return htmlPage(
    "Unsubscribe",
    `<p>Stop the promotional parts of My Hood Circle emails for ${escapeHtml(email)}? We'll still send the yearly confirmation itself, because it keeps your profile visible.</p>
<form method="post"><button type="submit">Unsubscribe</button></form>`,
  );
}

/** Also the target of the List-Unsubscribe one-click POST. */
export async function POST(_request: Request, ctx: Ctx) {
  const email = await emailFor(ctx);
  if (!email) return htmlPage("This link isn't valid", "<p>Please use the link in your latest email.</p>", 404);
  await markAddressUnsubscribed(appDb, email);
  return htmlPage("You're unsubscribed", "<p>We won't send you the promotional parts any more.</p>");
}
