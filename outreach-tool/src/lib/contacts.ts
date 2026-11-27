import { sql } from "./db.ts";
import { isValidEmail, normaliseEmail } from "./campaign-rules.ts";
import {
  CATEGORIES,
  INCORPORATION_STATUSES,
  LIMITS,
  STATUSES,
  type Category,
  type Incorporation,
  type Status,
} from "./constants.ts";
import { parseSocialUrl, registrableDomain } from "./extract.ts";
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
  incorporation_status: Incorporation;
  incorporation_signals: string;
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

export type IncorporationFields = { status: Incorporation; signals: string };

/** The account for social media links, otherwise the registrable domain. Empty when there is no usable link. */
export function sourceKey(sourceUrl: string): string {
  let url: URL;
  try {
    url = new URL(sourceUrl);
  } catch {
    return "";
  }
  const host = url.hostname.toLowerCase();
  if (!host) return "";
  if (isSocialHost(host)) return (parseSocialUrl(sourceUrl)?.label ?? host).toLowerCase();
  return registrableDomain(host);
}

export function dedupeKey(input: { category: Category; name: string; contact: string; source_url?: string }): string {
  const contact = input.contact.trim().toLowerCase();
  if (contact) return `c:${contact}`;
  const name = input.name.trim().toLowerCase();
  const source = sourceKey(input.source_url ?? "");
  return source ? `n:${input.category}|${name}|${source}` : `n:${input.category}|${name}`;
}

const EVENT_MAX = 400;

/** Adds a new event to the existing text. Skips repeats and never cuts an event in half. */
export function appendEvent(existing: string, incoming: string): string {
  const add = incoming.trim();
  if (!add) return existing;
  const current = existing.trim();
  if (!current) return add.slice(0, EVENT_MAX);
  if (current.toLowerCase().includes(add.toLowerCase())) return existing;
  const joined = `${current}; ${add}`;
  return joined.length <= EVENT_MAX ? joined : existing;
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

export async function insertContact(
  input: ContactInput,
  incorporation: IncorporationFields = { status: "unknown", signals: "" },
): Promise<{ id: number } | null> {
  const status = INCORPORATION_STATUSES.includes(incorporation.status) ? incorporation.status : "unknown";
  const rows = await sql<{ id: string }>(
    `insert into contacts (category, name, contact, source_url, event_description, notes, dedupe_key, incorporation_status, incorporation_signals)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     on conflict (dedupe_key) do nothing
     returning id`,
    [
      input.category,
      input.name,
      input.contact,
      input.source_url,
      input.event_description,
      input.notes,
      dedupeKey(input),
      status,
      clip(incorporation.signals, 500),
    ],
  );
  return rows[0] ? { id: Number(rows[0].id) } : null;
}

export type SaveResult = { id: number; created: boolean; eventAdded: boolean };

type ExistingRow = { id: string; event_description: string };

async function findExisting(input: ContactInput): Promise<ExistingRow | null> {
  const byKey = await sql<ExistingRow>("select id, event_description from contacts where dedupe_key = $1", [dedupeKey(input)]);
  if (byKey[0]) return byKey[0];
  if (input.contact.trim() !== "") return null;
  const source = sourceKey(input.source_url);
  if (!source) return null;
  const sameName = await sql<ExistingRow & { source_url: string }>(
    "select id, event_description, source_url from contacts where lower(btrim(name)) = $1 order by id",
    [input.name.trim().toLowerCase()],
  );
  return sameName.find((row) => sourceKey(row.source_url) === source) ?? null;
}

async function mergeEvent(row: ExistingRow, input: ContactInput): Promise<SaveResult> {
  const merged = appendEvent(row.event_description, input.event_description);
  const changed = merged !== row.event_description;
  if (changed) await sql("update contacts set event_description = $2, updated_at = now() where id = $1", [row.id, merged]);
  return { id: Number(row.id), created: false, eventAdded: changed };
}

/**
 * Saves a search result. A contact with the same email, or with no email but the same
 * name from the same source, is not inserted again: its new event text is appended instead.
 */
export async function saveFoundContact(
  input: ContactInput,
  incorporation: IncorporationFields = { status: "unknown", signals: "" },
): Promise<SaveResult> {
  const existing = await findExisting(input);
  if (existing) return mergeEvent(existing, input);
  const inserted = await insertContact(input, incorporation);
  if (inserted) return { id: inserted.id, created: true, eventAdded: false };
  const raced = await findExisting(input);
  if (raced) return mergeEvent(raced, input);
  return { id: 0, created: false, eventAdded: false };
}

export async function updateContact(
  id: number,
  input: ContactInput,
  extra: { status: Status; corporate_confirmed: boolean; incorporation_status?: Incorporation; incorporation_signals?: string },
): Promise<void> {
  if (!STATUSES.includes(extra.status)) throw new ValidationError("Unknown status.");
  const previous = (await sql<Contact>("select * from contacts where id = $1", [id]))[0];
  if (!previous) throw new ValidationError("Contact not found.");
  const incorporation = extra.incorporation_status ?? previous.incorporation_status;
  if (!INCORPORATION_STATUSES.includes(incorporation)) throw new ValidationError("Unknown incorporation status.");
  let signals = clip(extra.incorporation_signals ?? previous.incorporation_signals, 500);
  if (incorporation !== previous.incorporation_status && !/set by owner/i.test(signals)) {
    signals = clip(`${signals} Set by owner.`, 500);
  }
  try {
    await sql(
      `update contacts set category=$2, name=$3, contact=$4, source_url=$5, event_description=$6, notes=$7,
         status=$8, corporate_confirmed=$9, dedupe_key=$10, incorporation_status=$11, incorporation_signals=$12, updated_at=now() where id=$1`,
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
        incorporation,
        signals,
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
      [id, category, contact, dedupeKey({ category, name: c.name, contact, source_url: c.source_url })],
    );
  } catch (error) {
    if ((error as { code?: string }).code === "23505") {
      throw new ValidationError("Another contact already has that email or name.");
    }
    throw error;
  }
}

export async function setIncorporation(id: number, status: Incorporation): Promise<void> {
  if (!INCORPORATION_STATUSES.includes(status)) throw new ValidationError("Unknown incorporation status.");
  const rows = await sql<Contact>("select * from contacts where id = $1", [id]);
  const c = rows[0];
  if (!c) throw new ValidationError("Contact not found.");
  if (c.incorporation_status === status) return;
  const signals = /set by owner/i.test(c.incorporation_signals) ? c.incorporation_signals : clip(`${c.incorporation_signals} Set by owner.`, 500);
  await sql("update contacts set incorporation_status=$2, incorporation_signals=$3, updated_at=now() where id=$1", [id, status, signals]);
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
  incorporation?: string;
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
  if (filter.incorporation && INCORPORATION_STATUSES.includes(filter.incorporation as Incorporation)) {
    params.push(filter.incorporation);
    where.push(`incorporation_status = $${params.length}`);
  }
  const q = filter.q?.trim();
  if (q) {
    params.push(`%${q.replace(/[\\%_]/g, "\\$&")}%`);
    where.push(
      `(name ilike $${params.length} or contact ilike $${params.length} or source_url ilike $${params.length} or notes ilike $${params.length} or event_description ilike $${params.length} or incorporation_signals ilike $${params.length})`,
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
