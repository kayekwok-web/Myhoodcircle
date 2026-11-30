import { defaultShowDomain, emailDomainOf, isValidEmail, normaliseEmail } from "./webmail.ts";

export const ORGANISER_KINDS = [
  "government",
  "business",
  "charity",
  "community",
  "performer",
  "other",
  "myself",
] as const;
export type OrganiserKind = (typeof ORGANISER_KINDS)[number];

export const ORGANISER_KIND_LABELS: Record<OrganiserKind, string> = {
  government: "Government / public sector",
  business: "Business or self-employed",
  charity: "Charity",
  community: "Community group",
  performer: "Performer / band / artist",
  other: "Others",
  myself: "Myself",
};

/** Name of the lucide icon shown on a profile chip. */
export const ORGANISER_KIND_ICONS: Record<OrganiserKind, string> = {
  government: "Landmark",
  business: "Briefcase",
  charity: "HeartHandshake",
  community: "Users",
  performer: "Music",
  other: "Building2",
  myself: "User",
};

export const MAX_CUSTOM_PROFILES = 10;
export const MAX_ORGANISER_NAME = 120;
export const PROFILE_LIMIT_MESSAGE = "You've reached the limit of 10 profiles.";
export const ORGANISER_NAME_HELPER = "Use your organisation's name, e.g. Hackney Council.";
export const WEBMAIL_HELPER = "A free email address won't add trust, so we hide it by default.";

export function isOrganiserKind(value: unknown): value is OrganiserKind {
  return typeof value === "string" && (ORGANISER_KINDS as readonly string[]).includes(value);
}

export type ProfileStatus = "active" | "hidden";

/** What the owner sees. The email is private and never leaves owner-only responses. */
export type OrganiserProfile = {
  id: string;
  kind: OrganiserKind;
  organiserName: string;
  email: string;
  showDomain: boolean;
  /** When verified, show only "@domain" (true) or the whole email (false). */
  hidePersonalPart: boolean;
  /** Keep the contact email off this profile's activities. The profile itself still shows. */
  hideEmailFromPublic: boolean;
  defaultAddress: string;
  defaultPhone: string;
  defaultWebsite: string;
  logoUrl: string | null;
  isDefault: boolean;
  status: ProfileStatus;
  verifiedAt: string | null;
  lastVerifiedAt: string | null;
};

/** What the public sees about an organiser: a name and, optionally, "✓ @domain". */
export type PublicOrganiser = {
  id: string;
  name: string;
  kind: OrganiserKind | null;
  domain: string | null;
};

/** The domain badge shows only when the owner wants it and the email is verified. */
export function publicDomain(input: {
  email: string;
  showDomain: boolean;
  verifiedAt: string | Date | null;
  hidePersonalPart?: boolean;
}): string | null {
  if (!input.showDomain || !input.verifiedAt) return null;
  if (input.hidePersonalPart === false && input.email.includes("@")) return input.email;
  return emailDomainOf(input.email) || null;
}

/** "✓ @domain", or "✓ name@domain" when the owner chose to show the whole address. */
export function domainBadge(domain: string | null | undefined): string | null {
  if (!domain) return null;
  return domain.includes("@") ? `✓ ${domain}` : `✓ @${domain}`;
}

/** Only government profiles are verified with a work email; the rest show nothing or "Not verified". */
export function needsEmailVerification(kind: OrganiserKind): boolean {
  return kind === "government";
}

export type ProfileInput = {
  kind: OrganiserKind;
  organiserName: string;
  email: string;
  showDomain: boolean;
  hidePersonalPart: boolean;
  hideEmailFromPublic: boolean;
  defaultAddress: string;
  defaultPhone: string;
  defaultWebsite: string;
};

type Parsed = { ok: true; value: ProfileInput } | { ok: false; error: string };

const short = (value: unknown, max: number): string =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

/** Validates the organiser form. show_domain defaults from the email domain. */
export function parseProfileInput(
  body: Record<string, unknown>,
  safeUrl: (value: string) => string | null,
): Parsed {
  if (!isOrganiserKind(body.kind)) return { ok: false, error: "Please choose a type." };
  const organiserName = short(body.organiserName, MAX_ORGANISER_NAME + 1);
  if (!organiserName) return { ok: false, error: "Please add the organiser name." };
  if (organiserName.length > MAX_ORGANISER_NAME) {
    return { ok: false, error: "The organiser name is too long." };
  }
  const email = normaliseEmail(typeof body.email === "string" ? body.email : "");
  if (needsEmailVerification(body.kind)) {
    if (!isValidEmail(email)) return { ok: false, error: "Please enter a valid email address." };
  } else if (email && !isValidEmail(email)) {
    return { ok: false, error: "Please enter a valid email address." };
  }
  const rawWebsite = short(body.defaultWebsite, 2048);
  let defaultWebsite = "";
  if (rawWebsite) {
    const safe = safeUrl(rawWebsite);
    if (!safe) return { ok: false, error: "The website must start with http:// or https://." };
    defaultWebsite = safe;
  }
  return {
    ok: true,
    value: {
      kind: body.kind,
      organiserName,
      email,
      showDomain: typeof body.showDomain === "boolean" ? body.showDomain : defaultShowDomain(email),
      hidePersonalPart: typeof body.hidePersonalPart === "boolean" ? body.hidePersonalPart : true,
      hideEmailFromPublic: body.hideEmailFromPublic === true,
      defaultAddress: short(body.defaultAddress, 300),
      defaultPhone: short(body.defaultPhone, 40),
      defaultWebsite,
    },
  };
}
