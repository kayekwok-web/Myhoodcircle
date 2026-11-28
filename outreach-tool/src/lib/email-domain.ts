import { FREE_MAIL, GOV_HOST } from "./extract.ts";

export type EmailDomainType = "government" | "free-mail" | "other";

/** The lower-case domain after the last @, or null when the value is not an address. */
export function emailDomain(email: string): string | null {
  const value = email.trim().toLowerCase();
  const at = value.lastIndexOf("@");
  if (at < 1) return null;
  const domain = value.slice(at + 1).replace(/\.$/, "");
  if (!domain || /[\s@<>]/.test(domain) || !domain.includes(".")) return null;
  return domain;
}

/** Classifies the domain of an address: a government body, a free-mail provider, or anything else. */
export function emailDomainType(email: string): EmailDomainType {
  const domain = emailDomain(email);
  if (!domain) return "other";
  if (FREE_MAIL.has(domain)) return "free-mail";
  if (GOV_HOST.test(domain)) return "government";
  return "other";
}
