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

/**
 * Why an address cannot receive an email that names a government domain ({{gov_domain}}),
 * or null when it can. Used at review, at send time and when composing.
 */
export function govDomainBlocker(email: string): string | null {
  const domain = emailDomain(email);
  if (!domain) return "No valid email address.";
  const type = emailDomainType(email);
  if (type === "government") return null;
  return type === "free-mail"
    ? `Free-mail address (${domain}); this email refers to a government email domain.`
    : `Not a government email domain (${domain}); this email refers to a government email domain.`;
}
