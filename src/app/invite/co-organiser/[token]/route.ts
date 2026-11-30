import { appDb } from "@/lib/app-db";
import { getSessionUser } from "@/lib/auth";
import { acceptInvite, describeInvite, readInviteToken } from "@/lib/co-organisers";
import { htmlPage } from "@/lib/html-page";
import { linkSecret } from "@/lib/mail-config";
import { escapeHtml } from "@/lib/mail-templates";

type Ctx = { params: Promise<{ token: string }> };

const INVALID = () =>
  htmlPage("This invitation is no longer valid", `<p>Ask the organiser to send a new invitation.</p>`, 404);

export async function GET(_request: Request, { params }: Ctx) {
  const { token } = await params;
  const inviteId = readInviteToken(token, linkSecret());
  const invite = inviteId ? await describeInvite(appDb, inviteId) : null;
  if (!invite) return INVALID();
  const title = escapeHtml(invite.title || "an activity");
  const email = escapeHtml(invite.email);
  const user = await getSessionUser();
  if (!user) {
    return htmlPage(
      "You're invited to help organise an activity",
      `<p>You were invited to help organise <strong>${title}</strong>.</p>
<p>${
        invite.hasAccount
          ? `Sign in with <strong>${email}</strong>`
          : `Create a free account with <strong>${email}</strong>`
      }, then open this invitation link again to accept.</p>
<p><a class="btn" href="/account">${invite.hasAccount ? "Sign in" : "Sign up"}</a></p>`,
    );
  }
  if (invite.status === "accepted") {
    return htmlPage(
      "Invitation accepted",
      `<p>You can edit <strong>${title}</strong> from My Schedule.</p><p><a class="btn" href="/account/schedule">Open My Schedule</a></p>`,
    );
  }
  return htmlPage(
    "Help organise an activity",
    `<p>You were invited to help organise <strong>${title}</strong>. You'll be able to edit its details and cancel it. You won't be able to delete it or change who posts it.</p>
<form method="post"><button type="submit">Accept the invitation</button></form>`,
  );
}

export async function POST(_request: Request, { params }: Ctx) {
  const { token } = await params;
  const inviteId = readInviteToken(token, linkSecret());
  if (!inviteId) return INVALID();
  const user = await getSessionUser();
  if (!user) return htmlPage("Please sign in first", `<p><a class="btn" href="/account">Sign in</a></p>`, 401);
  const result = await acceptInvite(appDb, inviteId, user.id);
  if (!result.ok) {
    const hint = result.needsEmail
      ? `<p>It was sent to <strong>${escapeHtml(result.needsEmail)}</strong>. Sign in to the account that uses that email address.</p>`
      : "";
    return htmlPage("Could not accept the invitation", `<p>${escapeHtml(result.error)}</p>${hint}`, 403);
  }
  return htmlPage(
    "You're a co-organiser",
    `<p>You can now edit <strong>${escapeHtml(result.title || "the activity")}</strong> from My Schedule.</p>
<p><a class="btn" href="/account/schedule">Open My Schedule</a></p>`,
  );
}
