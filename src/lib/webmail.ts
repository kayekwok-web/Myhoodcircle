/** Free webmail hosts: an address here proves nothing about who someone works for. */
export const FREE_WEBMAIL_DOMAINS: ReadonlySet<string> = new Set([
  "gmail.com",
  "googlemail.com",
  "outlook.com",
  "outlook.co.uk",
  "hotmail.com",
  "hotmail.co.uk",
  "live.com",
  "live.co.uk",
  "msn.com",
  "yahoo.com",
  "yahoo.co.uk",
  "ymail.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
  "pm.me",
  "mail.com",
  "gmx.com",
  "gmx.co.uk",
  "zoho.com",
  "btinternet.com",
  "sky.com",
  "talktalk.net",
  "virginmedia.com",
]);

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normaliseEmail(email)) && email.length <= 254;
}

/** The part after the @, lower-cased; "" when there is no usable domain. */
export function emailDomainOf(email: string): string {
  const value = normaliseEmail(email);
  const at = value.lastIndexOf("@");
  if (at < 1) return "";
  return value.slice(at + 1);
}

export function isFreeWebmail(emailOrDomain: string): boolean {
  const domain = emailOrDomain.includes("@")
    ? emailDomainOf(emailOrDomain)
    : emailOrDomain.trim().toLowerCase();
  return FREE_WEBMAIL_DOMAINS.has(domain);
}

/** "✓ @domain" is on by default only for custom domains. */
export function defaultShowDomain(email: string): boolean {
  const domain = emailDomainOf(email);
  return domain !== "" && !isFreeWebmail(domain);
}
