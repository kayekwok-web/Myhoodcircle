import { sql } from "./db.ts";
import { normaliseEmail } from "./campaign-rules.ts";

export async function isSuppressed(email: string): Promise<boolean> {
  const rows = await sql("select 1 from suppressions where email = $1", [normaliseEmail(email)]);
  return rows.length > 0;
}

export async function suppressedSet(emails: string[]): Promise<Set<string>> {
  if (emails.length === 0) return new Set();
  const rows = await sql<{ email: string }>(
    "select email from suppressions where email = any($1::text[])",
    [emails.map(normaliseEmail)],
  );
  return new Set(rows.map((r) => r.email));
}

/** Records an opt-out: suppression list first, then every matching contact is marked unsubscribed. */
export async function recordOptOut(email: string, reason = "unsubscribed"): Promise<void> {
  const address = normaliseEmail(email);
  await sql(
    "insert into suppressions (email, reason) values ($1, $2) on conflict (email) do nothing",
    [address, reason],
  );
  await sql(
    "update contacts set status = 'unsubscribed', updated_at = now() where lower(contact) = $1 and category <> 'social'",
    [address],
  );
  await sql(
    "update send_queue set state = 'skipped', detail = 'Unsubscribed before sending', updated_at = now() where lower(email) = $1 and state = 'queued'",
    [address],
  );
}
