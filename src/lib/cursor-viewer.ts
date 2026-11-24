import "server-only";
import { getIdentity } from "../../cursor/identity";

export type CursorPerson = {
  email: string;
  name: string;
  sub: string;
};

/**
 * Private/team apps always have a Cursor-signed viewer. MHC accounts must use
 * that verified email — never a client-chosen address that was never proven.
 */
export async function requireCursorPerson(
  request: Request,
): Promise<{ ok: true; person: CursorPerson } | { ok: false; error: string }> {
  const identity = await getIdentity(request);
  if (!identity.verified) {
    return {
      ok: false,
      error: "Sign in to Cursor to continue.",
    };
  }
  if (identity.simulated && process.env.CURSOR_APP_ID) {
    return {
      ok: false,
      error: "Sign in to Cursor to continue.",
    };
  }
  if (identity.kind !== "person") {
    return {
      ok: false,
      error: "This action needs a signed-in Cursor person, not an API key.",
    };
  }
  if (!identity.emailVerified || !identity.email.trim()) {
    return {
      ok: false,
      error: "Your Cursor account needs a verified email address.",
    };
  }
  return {
    ok: true,
    person: {
      email: identity.email.trim().toLowerCase(),
      name: identity.name?.trim() || "",
      sub: identity.sub,
    },
  };
}

export async function requireCursorEmailMatch(
  request: Request,
  email: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const person = await requireCursorPerson(request);
  if (!person.ok) return person;
  if (person.person.email !== email.trim().toLowerCase()) {
    return {
      ok: false,
      error:
        "Account email must match the email on your signed-in Cursor account.",
    };
  }
  return { ok: true };
}
