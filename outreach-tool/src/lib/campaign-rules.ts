import { type Category, type Status } from "./constants.ts";

export class RuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RuleError";
  }
}

const COUPON_PATTERN =
  /\bcoupons?\b|\bvouchers?\b|\bdiscount codes?\b|\b(?:two|2)[\s-]months?[\s-]+(?:free|trial)\b|\bfree for (?:the first )?(?:two|2) months\b|\b(?:two|2) months? (?:of )?free\b/i;

export function containsCouponOffer(text: string): boolean {
  return COUPON_PATTERN.test(text);
}

const PLACEHOLDER = /\{\{\s*([a-z_]+)\s*\}\}/gi;
export const KNOWN_PLACEHOLDERS = new Set(["name", "org_name", "gov_domain", "sender_name"]);

export function usesPlaceholder(text: string, key: string): boolean {
  for (const m of text.matchAll(PLACEHOLDER)) {
    if (m[1].toLowerCase() === key) return true;
  }
  return false;
}

export function unknownPlaceholders(text: string): string[] {
  const bad = new Set<string>();
  for (const m of text.matchAll(PLACEHOLDER)) {
    if (!KNOWN_PLACEHOLDERS.has(m[1].toLowerCase())) bad.add(m[0]);
  }
  return [...bad];
}

/** Content rules that apply to a campaign template. Throws RuleError when broken. */
export function assertCampaignContent(target: Category, subject: string, body: string): void {
  if (!subject.trim()) throw new RuleError("The subject cannot be empty.");
  if (!body.trim()) throw new RuleError("The email body cannot be empty.");
  if (subject.length > 150) throw new RuleError("The subject is too long (150 characters at most).");
  if (body.length > 8000) throw new RuleError("The body is too long (8,000 characters at most).");
  if (/[\r\n]/.test(subject)) throw new RuleError("The subject must be a single line.");
  const bad = unknownPlaceholders(`${subject}\n${body}`);
  if (bad.length) throw new RuleError(`Unknown placeholder ${bad.join(", ")}. Supported placeholders: {{name}} (or {{org_name}}), {{gov_domain}} and {{sender_name}}.`);
  if (target === "government" && containsCouponOffer(`${subject}\n${body}`)) {
    throw new RuleError(
      "The coupon offer is for private organisations and charities only. Remove any coupon, voucher or two-months-free wording from the government campaign.",
    );
  }
}

export type ContactLike = {
  category: Category;
  contact: string;
  status: Status;
  corporate_confirmed: boolean;
};

const EMAIL_RE = /^[^\s@<>"',;:()[\]\\]+@[^\s@<>"',;:()[\]\\]+\.[a-z]{2,24}$/i;

export function isValidEmail(value: string): boolean {
  return value.length <= 254 && EMAIL_RE.test(value.trim());
}

export type Eligibility = { ok: true } | { ok: false; reason: string };

/** The single decision about whether a contact may receive a given campaign. */
export function evaluateEligibility(
  contact: ContactLike,
  target: Category,
  suppressed: boolean,
): Eligibility {
  if (contact.category === "social") {
    return { ok: false, reason: "Social media individuals are never emailed (UK law)." };
  }
  if (target !== contact.category) {
    return { ok: false, reason: "Category does not match this campaign." };
  }
  if (!isValidEmail(contact.contact)) return { ok: false, reason: "No valid email address." };
  if (contact.status !== "new") return { ok: false, reason: `Status is ${contact.status}.` };
  if (suppressed) return { ok: false, reason: "Address is on the suppression list." };
  if (contact.category === "organisation" && !contact.corporate_confirmed) {
    return { ok: false, reason: "Corporate or organisational address not confirmed." };
  }
  return { ok: true };
}

export function normaliseEmail(value: string): string {
  return value.trim().toLowerCase();
}
