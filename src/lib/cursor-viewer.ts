import "server-only";
import { getIdentity } from "../../cursor/identity";

/**
 * For organiser privileges: the MHC email must match the signed-in Cursor
 * viewer's verified email. That proves mailbox ownership via Cursor sign-in
 * (no client-visible codes, no self-asserted domain alone).
 */
export async function requireCursorEmailMatch(
  request: Request,
  email: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const identity = await getIdentity(request);
  if (!identity.verified) {
    return {
      ok: false,
      error:
        "Sign in to Cursor to create or use an organiser account.",
    };
  }
  // Hosted apps must never accept the local simulated viewer.
  if (identity.simulated && process.env.CURSOR_APP_ID) {
    return {
      ok: false,
      error: "Sign in to Cursor to create or use an organiser account.",
    };
  }
  if (identity.kind !== "person") {
    return {
      ok: false,
      error: "Organiser actions need a signed-in Cursor person, not an API key.",
    };
  }
  if (!identity.emailVerified || !identity.email.trim()) {
    return {
      ok: false,
      error: "Your Cursor account needs a verified email address.",
    };
  }
  if (
    identity.email.trim().toLowerCase() !== email.trim().toLowerCase()
  ) {
    return {
      ok: false,
      error:
        "Organiser email must match the email on your signed-in Cursor account.",
    };
  }
  return { ok: true };
}
