import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import type { Db } from "../../src/lib/db-port.ts";

export type TestDb = Db & { raw: PGlite; close(): Promise<void> };

/** An in-memory database with every migration applied. */
export async function makeDb(): Promise<TestDb> {
  const raw = new PGlite();
  for (const file of readdirSync("migrations").filter((f) => f.endsWith(".sql")).sort()) {
    await raw.exec(readFileSync(`migrations/${file}`, "utf8"));
  }
  return {
    raw,
    query: async <T>(text: string, params: unknown[] = []) =>
      (await raw.query<T>(text, params)).rows,
    close: () => raw.close(),
  };
}

let counter = 0;

export async function insertUser(
  db: Db,
  email = `user${++counter}@example.com`,
  name = "Test User",
): Promise<string> {
  const rows = await db.query<{ id: string }>(
    `insert into users (email, password_hash, display_name) values ($1, 'x', $2) returning id`,
    [email, name],
  );
  return rows[0].id;
}

export async function insertProfile(
  db: Db,
  ownerId: string,
  overrides: {
    name?: string;
    email?: string;
    lastVerifiedAt?: Date | null;
    status?: "active" | "hidden";
  } = {},
): Promise<string> {
  const n = ++counter;
  const rows = await db.query<{ id: string }>(
    `insert into organiser_profiles
       (owner_user_id, kind, organiser_name, email, status, verified_at, last_verified_at)
     values ($1, 'government', $2, $3, $4, $5, $5) returning id`,
    [
      ownerId,
      overrides.name ?? `Org ${n}`,
      overrides.email ?? `org${n}@acme-${n}.co.uk`,
      overrides.status ?? "active",
      overrides.lastVerifiedAt === undefined ? new Date("2026-01-01T00:00:00Z") : overrides.lastVerifiedAt,
    ],
  );
  return rows[0].id;
}
