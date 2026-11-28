import type { Metadata } from "next";
import { FOOTER_IDENTITY_LINE } from "@/lib/constants";
import { recordOptOut } from "@/lib/suppression";
import { getTokenSecret, verifyToken } from "@/lib/tokens";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Unsubscribe",
  robots: { index: false, follow: false },
};

export default async function UnsubscribePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const payload = verifyToken(token, await getTokenSecret());

  let state: "done" | "test" | "invalid" = "invalid";
  if (payload?.t) {
    state = "test";
  } else if (payload) {
    await recordOptOut(payload.e);
    state = "done";
  }

  return (
    <main className="public-page">
      <div className="card public-card">
        {state === "done" && payload ? (
          <>
            <h1>You have been unsubscribed</h1>
            <p>
              <strong>{maskEmail(payload.e)}</strong> will not receive any more emails from My Hood Circle. This takes
              effect immediately.
            </p>
            <p className="muted">If this was a mistake, you do not need to do anything else. We will simply not email you again.</p>
          </>
        ) : null}
        {state === "test" ? (
          <>
            <h1>This is a test link</h1>
            <p>This unsubscribe link came from a test email, so nothing was changed.</p>
          </>
        ) : null}
        {state === "invalid" ? (
          <>
            <h1>This link is not valid</h1>
            <p>The unsubscribe link is incomplete or has been altered. Please use the link exactly as it appears at the bottom of the email.</p>
          </>
        ) : null}
        <p className="footnote">{FOOTER_IDENTITY_LINE}</p>
      </div>
    </main>
  );
}

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!domain) return "This address";
  const shown = local.length <= 2 ? local[0] ?? "" : local.slice(0, 2);
  return `${shown}${"*".repeat(Math.max(local.length - shown.length, 1))}@${domain}`;
}
