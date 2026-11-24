import { mkdir, readdir, readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import pg from "pg";

const databaseUrl = process.env.DATABASE_URL?.trim() ?? "";

type GlobalDb = typeof globalThis & {
  __mhcPgPool?: pg.Pool;
  __mhcPglite?: Promise<PGlite>;
};

const g = globalThis as GlobalDb;

export async function sql<T = Record<string, unknown>>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  if (databaseUrl !== "") {
    g.__mhcPgPool ??= new pg.Pool({
      connectionString: databaseUrl,
      max: 5,
    });
    return (await g.__mhcPgPool.query(text, params)).rows as T[];
  }
  g.__mhcPglite ??= startLocal().catch((error: unknown) => {
    g.__mhcPglite = undefined;
    throw error;
  });
  return (await (await g.__mhcPglite).query<T>(text, params)).rows;
}

async function startLocal(): Promise<PGlite> {
  await mkdir("data", { recursive: true });
  const db = new PGlite("data/mhc-local");
  const files = (await readdir("migrations").catch(() => []))
    .filter((f) => f.endsWith(".sql"))
    .sort();
  for (const file of files) {
    await db.exec(await readFile(`migrations/${file}`, "utf8"));
  }
  return db;
}
