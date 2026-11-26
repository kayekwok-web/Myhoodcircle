import { sql } from "./db.ts";
import { isValidEmail, normaliseEmail } from "./campaign-rules.ts";
import {
  CATEGORIES,
  LIMITS,
  STATUSES,
  type Category,
  type Status,
} from "./constants.ts";
import { parseSocialUrl } from "./extract.ts";
import { isSocialHost, validatePublicUrl } from "./net-guard.ts";

export type Contact = {
  id: number;
  category: Category;
  name: string;
  contact: string;
  source_url: string;
  event_description: string;
  notes: string;
  status: Status;
  corporate_confirmed: boolean;
  created_at: string;
  last_emailed_at: string | null;
};

export type ContactInput = {
  category: Category;
  name: string;
  contact: string;
  source_url: string;
  event_description: string;
  notes: string;
};

export function dedupeKey(input: { category: Category; name: string; contact: string }): string {
  const contact = input.contact.trim().toLowerCase();
  if (contact) return `c:${contact}`;
  return `n:${input.category}|${input.name.trim().toLowerCase()}`;
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

const clip = (s: string, n: number) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, n);

/** Validates and normalises a contact that came from a form or from the crawler. */
export function cleanContactInput(raw: Partial<ContactInput>): ContactInput {
  const category = raw.category as Category;
  if (!CATEGORIES.includes(category)) throw new ValidationError("Choose a category.");
  const name = clip(raw.name ?? "", 160);
  if (!name) throw new ValidationError("Name or organisation is required.");
  let contact = clip(raw.contact ?? "", 200);
  if (category === "social") {
    if (contact.includes("@") && isValidEmail(contact)) {
      throw new ValidationError("Social media contacts hold an account name, not an email address.");
    }
  } else if (contact) {
    contact = normaliseEmail(contact);
    if (!isValidEmail(contact)) throw new ValidationError("That does not look like a valid email address.");
  }
  let source = clip(raw.source_url ?? "", 500);
  if (source) {
    try {
      source = validatePublicUrl(source).toString();
    } catch {
      throw new ValidationError("The source must be a public http or https web address.");
    }
  }
  return {
    category,
    name,
    contact,
    source_url: source,
    event_description: clip(raw.event_description ?? "", 400),
    notes: clip(raw.notes ?? "", 1000),
  };
}

export async function insertContact(input: ContactInput): Promise<{ id: number } | null> {
  const rows = await sql<{ id: string }>(
    `insert into contacts (category, name, contact, source_url, event_description, notes, dedupe_key)
     values ($1, $2, $3, $4, $5, $6, $7)
     on conflict (dedupe_key) do nothing
     returning id`,
    [input.category, input.name, input.contact, input.source_url, input.event_description, input.notes, dedupeKey(input)],
  );
  return rows[0] ? { id: Number(rows[0].id) } : null;
}

export async function updateContact(
  id: number,
  input: ContactInput,
  extra: { status: Status; corporate_confirmed: boolean },
): Promise<void> {
  if (!STATUSES.includes(extra.status)) throw new ValidationError("Unknown status.");
  try {
    await sql(
      `update contacts set category=$2, name=$3, contact=$4, source_url=$5, event_description=$6, notes=$7,
         status=$8, corporate_confirmed=$9, dedupe_key=$10, updated_at=now() where id=$1`,
      [
        id,
        input.category,
        input.name,
        input.contact,
        input.source_url,
        input.event_description,
        input.notes,
        extra.status,
        extra.corporate_confirmed,
        dedupeKey(input),
      ],
    );
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      throw new ValidationError("Another contact already has that email or name.");
    }
    throw error;
  }
  if ((extra.status === "unsubscribed" || extra.status === "bounced") && isValidEmail(input.contact) && input.category !== "social") {
    await sql(
      "insert into suppressions (email, reason) values ($1, $2) on conflict (email) do nothing",
      [normaliseEmail(input.contact), extra.status === "bounced" ? "bounced" : "unsubscribed (set manually)"],
    );
  }
}

export async function setCategory(id: number, category: Category): Promise<void> {
  if (!CATEGORIES.includes(category)) throw new ValidationError("Unknown category.");
  const rows = await sql<Contact>("select * from contacts where id = $1", [id]);
  const c = rows[0];
  if (!c) throw new ValidationError("Contact not found.");
  const contact = category === "social" || c.contact === "" || isValidEmail(c.contact) ? c.contact : "";
  try {
    await sql(
      "update contacts set category=$2, contact=$3, dedupe_key=$4, corporate_confirmed=false, updated_at=now() where id=$1",
      [id, category, contact, dedupeKey({ category, name: c.name, contact })],
    );
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      throw new ValidationError("Another contact already has that email or name.");
    }
    throw error;
  }
}

export async function setCorporateConfirmed(id: number, value: boolean): Promise<void> {
  await sql("update contacts set corporate_confirmed=$2, updated_at=now() where id=$1", [id, value]);
}

export async function deleteContact(id: number): Promise<void> {
  await sql("delete from contacts where id = $1", [id]);
}

export type ContactFilter = {
  category?: string;
  status?: string;
  q?: string;
  page?: number;
  limit?: number;
  excludeSocial?: boolean;
  onlySocial?: boolean;
};

export async function listContacts(filter: ContactFilter): Promise<{ rows: Contact[]; total: number }> {
  const where: string[] = [];
  const params: unknown[] = [];
  if (filter.onlySocial) where.push("category = 'social'");
  else if (filter.category && CATEGORIES.includes(filter.category as Category)) {
    params.push(filter.category);
    where.push(`category = $${params.length}`);
  } else if (filter.excludeSocial) where.push("category <> 'social'");
  if (filter.status && STATUSES.includes(filter.status as Status)) {
    params.push(filter.status);
    where.push(`status = $${params.length}`);
  }
  const q = filter.q?.trim();
  if (q) {
    params.push(`%${q.replace(/[\\%_]/g, "\\$&")}%`);
    where.push(
      `(name ilike $${params.length} or contact ilike $${params.length} or source_url ilike $${params.length} or notes ilike $${params.length} or event_description ilike $${params.length})`,
    );
  }
  const clause = where.length ? `where ${where.join(" and ")}` : "";
  const totalRows = await sql<{ n: string }>(`select count(*) as n from contacts ${clause}`, params);
  const page = Math.max(1, filter.page ?? 1);
  const limit = Math.min(Math.max(1, filter.limit ?? LIMITS.maxContactsPerPage), 500);
  const rows = await sql<Contact>(
    `select * from contacts ${clause} order by created_at desc, id desc limit ${limit} offset ${(page - 1) * limit}`,
    params,
  );
  return { rows: rows.map(normaliseRow), total: Number(totalRows[0].n) };
}

export function normaliseRow(r: Contact): Contact {
  return {
    ...r,
    id: Number(r.id),
    created_at: new Date(r.created_at).toISOString(),
    last_emailed_at: r.last_emailed_at ? new Date(r.last_emailed_at).toISOString() : null,
  };
}

export async function getContactsByIds(ids: number[]): Promise<Contact[]> {
  if (ids.length === 0) return [];
  const rows = await sql<Contact>("select * from contacts where id = any($1::bigint[]) order by id", [ids]);
  return rows.map(normaliseRow);
}

export async function countsByCategory(): Promise<Record<string, number>> {
  const rows = await sql<{ category: string; n: string }>("select category, count(*) as n from contacts group by category");
  return Object.fromEntries(rows.map((r) => [r.category, Number(r.n)]));
}

export function socialLabelFromUrl(url: string): string | null {
  return isSocialHost(safeHost(url)) ? (parseSocialUrl(url)?.label ?? null) : null;
}

function safeHost(url: string): string {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
}
