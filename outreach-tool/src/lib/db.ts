import { mkdir, readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";

type GlobalDb = typeof globalThis & {
  __outreachPool?: pg.Pool;
  __outreachLocal?: Promise<PGlite>;
};

const g = globalThis as GlobalDb;

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    g.__outreachPool ??= new pg.Pool({ connectionString: databaseUrl, max: 5 });
    return (await g.__outreachPool.query(text, params)).rows as T[];
  }
  g.__outreachLocal ??= startLocal().catch((error: unknown) => {
    g.__outreachLocal = undefined;
    throw error;
  });
  return (await (await g.__outreachLocal).query<T>(text, params)).rows;
}

async function startLocal(): Promise<PGlite> {
  const dir = process.env.OUTREACH_LOCAL_DB_DIR?.trim();
  if (dir) await mkdir(dir, { recursive: true });
  const db = dir ? new PGlite(dir) : new PGlite();
  const files = (await readdir("migrations").catch(() => []))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
  }
  return db;
}
