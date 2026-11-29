import { createHmac, timingSafeEqual } from "node:crypto";
import { normaliseEmail } from "./recipients.ts";

function sign(email: string, secret: string): string {
  return createHmac("sha256", secret).update(email).digest("base64url");
}

export function unsubscribeToken(email: string, secret: string): string {
  const clean = normaliseEmail(email);
  return `${Buffer.from(clean).toString("base64url")}.${sign(clean, secret)}`;
}

export function verifyUnsubscribeToken(token: string, secret: string): string | null {
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;
  const email = Buffer.from(encoded, "base64url").toString("utf8");
  const expected = Buffer.from(sign(email, secret));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return email;
}

export function unsubscribeUrl(baseUrl: string, email: string, secret: string): string {
  return `${baseUrl}/unsubscribe/${unsubscribeToken(email, secret)}`;
}
