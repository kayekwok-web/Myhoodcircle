import { detectIncorporation } from "./incorporation.ts";
import { cleanContactInput, dedupeKey, insertContact, ValidationError } from "./contacts.ts";
import { sql } from "./db.ts";
import { MAX_UPLOAD_ROWS } from "./contact-file.ts";

export type ImportRowInput = {
  name: string;
  contact: string;
  category: string;
  source_url?: string;
  event_description?: string;
  notes?: string;
};

export type ImportResult = {
  /** Contact ids for every row that is now stored, new or already there. */
  ids: number[];
  created: number;
  existing: number;
  rejected: { name: string; contact: string; reason: string }[];
};

/**
 * Saves uploaded rows as ordinary contacts with the same checks as the manual form:
 * the same validation, incorporation detection and duplicate rule. A row whose contact
 * already exists is not changed; its existing id is returned so it can still be selected.
 * Social media rows are refused, because they are never emailed.
 */
export async function importContacts(rows: ImportRowInput[]): Promise<ImportResult> {
  if (rows.length > MAX_UPLOAD_ROWS) throw new ValidationError(`Add at most ${MAX_UPLOAD_ROWS} contacts at a time.`);
  const result: ImportResult = { ids: [], created: 0, existing: 0, rejected: [] };
  const seen = new Set<number>();
  for (const row of rows) {
    const shown = { name: String(row.name ?? "").slice(0, 80), contact: String(row.contact ?? "").slice(0, 120) };
    try {
      if (row.category !== "government" && row.category !== "organisation") {
        throw new ValidationError("Only government department and private organisation rows can be emailed.");
      }
      const input = cleanContactInput({
        category: row.category,
        name: row.name,
        contact: row.contact,
        source_url: row.source_url,
        event_description: row.event_description,
        notes: row.notes,
      });
      if (!input.contact) throw new ValidationError("An email address is required.");
      const detected = detectIncorporation({ name: input.name, url: input.source_url });
      const saved = await insertContact(input, { status: detected.status, signals: detected.note });
      let id: number;
      if (saved) {
        id = saved.id;
        result.created++;
      } else {
        const found = await sql<{ id: string }>("select id from contacts where dedupe_key = $1", [dedupeKey(input)]);
        if (!found[0]) throw new ValidationError("That contact could not be saved.");
        id = Number(found[0].id);
        result.existing++;
      }
      if (!seen.has(id)) {
        seen.add(id);
        result.ids.push(id);
      }
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error;
      result.rejected.push({ ...shown, reason: error.message });
    }
  }
  return result;
}
