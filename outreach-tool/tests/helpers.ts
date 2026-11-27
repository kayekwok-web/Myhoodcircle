delete process.env.DATABASE_URL;
delete process.env.OUTREACH_EMAIL_API_KEY;
delete process.env.OUTREACH_FROM_ADDRESS;
delete process.env.OUTREACH_PUBLIC_BASE_URL;
delete process.env.OUTREACH_LOCAL_DB_DIR;

import { insertContact } from "../src/lib/contacts.ts";
import type { Category } from "../src/lib/constants.ts";

let counter = 0;

export async function makeContact(category: Category, contact: string, extra: { name?: string; corporate?: boolean } = {}) {
  counter++;
  const saved = await insertContact({
    category,
    name: extra.name ?? `Org ${counter}`,
    contact,
    source_url: "https://example.org/",
    event_description: "",
    notes: "",
  });
  if (!saved) throw new Error("duplicate in test");
  if (extra.corporate) {
    const { setCorporateConfirmed } = await import("../src/lib/contacts.ts");
    await setCorporateConfirmed(saved.id, true);
  }
  return saved.id;
}

import { sql } from "../src/lib/db.ts";
import type { MailConfig } from "../src/lib/mail-provider.ts";

export async function resetQueue() {
  await sql("delete from send_log");
  await sql("delete from send_queue");
  await sql("delete from send_runs");
  await sql("delete from app_settings where key like 'send_gate:%'");
}

/** Pretends the send gap has already passed, so the next step may send. */
export async function openGate() {
  await sql("update app_settings set value = (now() - interval '1 hour')::text where key like 'send_gate:%'");
}

/** A live configuration whose provider only records messages. It never touches the network. */
export function fakeLive(sent: { to: string; subject: string }[]): MailConfig {
  return {
    mode: "live",
    from: "hello@example.org",
    publicBaseUrl: "https://example.org",
    liveBlockedReason: null,
    provider: {
      name: "fake",
      async send(email) {
        sent.push({ to: email.to, subject: email.subject });
        return { id: `fake-${sent.length}` };
      },
    },
  };
}
