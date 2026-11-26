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
