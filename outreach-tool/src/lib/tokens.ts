import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { sql } from "./db.ts";

export type UnsubscribePayload = { e: string; c: number; t?: 1 };

let cachedSecret: string | undefined;

export async function getTokenSecret(): Promise<string> {
  const fromEnv = process.env.OUTREACH_TOKEN_SECRET?.trim();
  if (fromEnv) return fromEnv;
  if (cachedSecret) return cachedSecret;
  await sql(
    "insert into app_settings (key, value) values ('token_secret', $1) on conflict (key) do nothing",
    [randomBytes(32).toString("hex")],
  );
  const rows = await sql<{ value: string }>("select value from app_settings where key = 'token_secret'");
  cachedSecret = rows[0].value;
  return cachedSecret;
}

const b64 = (buf: Buffer | string) => Buffer.from(buf).toString("base64url");

export function signToken(payload: UnsubscribePayload, secret: string): string {
  const body = b64(JSON.stringify(payload));
  const sig = b64(createHmac("sha256", secret).update(body).digest());
  return `${body}.${sig}`;
}

export function verifyToken(token: string, secret: string): UnsubscribePayload | null {
  const parts = token.split(".");
  if (parts.length !== 2 || token.length > 600) return null;
  const [body, sig] = parts;
  const expected = createHmac("sha256", secret).update(body).digest();
  let given: Buffer;
  try {
    given = Buffer.from(sig, "base64url");
  } catch {
    return null;
  }
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as Partial<UnsubscribePayload>;
    if (typeof data.e !== "string" || !data.e.includes("@") || typeof data.c !== "number") return null;
    return { e: data.e.toLowerCase(), c: data.c, ...(data.t ? { t: 1 as const } : {}) };
  } catch {
    return null;
  }
}
