import { sql } from "@/lib/db";
import type { Db } from "./db-port.ts";

/** The app's shared database (Postgres, or local PGlite when DATABASE_URL is unset). */
export const appDb: Db = {
  query: <T = Record<string, unknown>>(text: string, params: unknown[] = []) =>
    sql<T>(text, params),
};
