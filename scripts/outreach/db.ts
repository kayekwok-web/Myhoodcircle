import { mkdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

export type Db = {
  query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<T[]>;
  close(): Promise<void>;
};

export const SCHEMA = `
create table if not exists outreach_recipients (
  id bigserial primary key,
  email text not null unique check (email = lower(btrim(email))),
  type text not null check (type in ('gov', 'business')),
  org_name text not null,
  status text not null default 'pending'
    check (status in ('pending', 'sent', 'failed', 'unsubscribed')),
  sent_at timestamptz
);
create index if not exists outreach_recipients_status_idx on outreach_recipients (status, id);
`;

export async function openDb(env: NodeJS.ProcessEnv = process.env): Promise<Db> {
  const url = (env.DATABASE_URL ?? "").trim();
  if (url !== "") {
    const pool = new pg.Pool({ connectionString: url, max: 3 });
    return {
      query: async (text, params = []) => (await pool.query(text, params)).rows,
      close: () => pool.end(),
    };
  }
  return openLocalDb(env.OUTREACH_LOCAL_DB_DIR?.trim() || "data/outreach-local");
}

export async function openLocalDb(dir?: string): Promise<Db> {
  if (dir) await mkdir("data", { recursive: true });
  const db = new PGlite(dir);
  return {
    query: async <T>(text: string, params: unknown[] = []) =>
      (await db.query<T>(text, params)).rows,
    close: () => db.close(),
  };
}

export async function ensureSchema(db: Db): Promise<void> {
  await db.query("select 1");
  for (const statement of SCHEMA.split(";").map((s) => s.trim()).filter(Boolean)) {
    await db.query(statement);
  }
}
