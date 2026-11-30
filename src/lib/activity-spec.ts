import type { AccessibilityTag, PlaceType, PublicContact } from "./types.ts";

/** Fixed option lists and small pure helpers for the richer create-activity form. */

export const POINT_TYPES: ReadonlyArray<{ id: PlaceType; label: string }> = [
  { id: "entrance", label: "Main entrance" },
  { id: "accessible_entrance", label: "Accessible entrance" },
  { id: "parking", label: "Parking" },
  { id: "meeting", label: "Meeting point" },
  { id: "stage", label: "Stage" },
  { id: "stall", label: "Stall" },
  { id: "toilet", label: "Toilets" },
  { id: "wheelchair_viewing", label: "Wheelchair viewing area" },
  { id: "other", label: "Other" },
];

export function isPointType(value: unknown): value is PlaceType {
  return POINT_TYPES.some((t) => t.id === value);
}

export const AGE_TAGS = [
  { id: "under3", label: "Under 3", min: 0, max: 2 },
  { id: "3to5", label: "3–5", min: 3, max: 5 },
  { id: "6to11", label: "6–11", min: 6, max: 11 },
  { id: "12to17", label: "12–17", min: 12, max: 17 },
  { id: "18plus", label: "18+", min: 18, max: null },
  { id: "65plus", label: "65+", min: 65, max: null },
  { id: "all", label: "All ages", min: null, max: null },
] as const;
export type AgeTagId = (typeof AGE_TAGS)[number]["id"];

export function isAgeTag(value: unknown): value is AgeTagId {
  return AGE_TAGS.some((t) => t.id === value);
}

/** Smallest range covering the chosen tags. "All ages" (or nothing chosen) means no limit. */
export function ageRangeFromTags(tags: readonly string[]): { min: number | null; max: number | null } {
  const chosen = AGE_TAGS.filter((t) => tags.includes(t.id));
  if (chosen.length === 0 || chosen.some((t) => t.id === "all")) return { min: null, max: null };
  const min = Math.min(...chosen.map((t) => t.min ?? 0));
  const open = chosen.some((t) => t.max === null);
  const max = open ? null : Math.max(...chosen.map((t) => t.max ?? 0));
  return { min, max };
}

/** The legacy "special age" filter values implied by the tags. */
export function specialAgesFromTags(tags: readonly string[]): ("18+" | "65+")[] {
  const out: ("18+" | "65+")[] = [];
  if (tags.includes("18plus")) out.push("18+");
  if (tags.includes("65plus")) out.push("65+");
  return out;
}

export const WHEELCHAIR_OPTIONS = [
  { id: "", label: "Not stated" },
  { id: "full", label: "Wheelchair accessible" },
  { id: "partial", label: "Partly accessible" },
  { id: "none", label: "Not wheelchair accessible" },
] as const;
export type WheelchairId = (typeof WHEELCHAIR_OPTIONS)[number]["id"];

export function isWheelchair(value: unknown): value is WheelchairId {
  return WHEELCHAIR_OPTIONS.some((o) => o.id === value);
}

export const FAMILY_FACILITIES = [
  { id: "baby_changing", label: "Baby changing" },
  { id: "buggy_access", label: "Buggy access" },
  { id: "high_chairs", label: "High chairs" },
  { id: "toilets", label: "Toilets" },
  { id: "quiet_space", label: "Quiet space" },
] as const;
export type FacilityId = (typeof FAMILY_FACILITIES)[number]["id"];

export function isFacility(value: unknown): value is FacilityId {
  return FAMILY_FACILITIES.some((f) => f.id === value);
}

export type PriceKind = "free" | "paid" | "donation";
export const PRICE_KINDS: ReadonlyArray<{ id: PriceKind; label: string }> = [
  { id: "free", label: "Free" },
  { id: "paid", label: "Paid" },
  { id: "donation", label: "Donation" },
];

export function isPriceKind(value: unknown): value is PriceKind {
  return PRICE_KINDS.some((k) => k.id === value);
}

/** Text shown on cards: "Free", "£5", "From £5", "Donation". Empty when no price was given. */
export function priceLabel(price: { kind: PriceKind | ""; amount?: string; from?: boolean }): string {
  if (price.kind === "free") return "Free";
  if (price.kind === "donation") return "Donation";
  if (price.kind === "paid") {
    const amount = (price.amount ?? "").trim().replace(/^£/, "");
    if (!amount) return "Paid";
    return `${price.from ? "From " : ""}£${amount}`;
  }
  return "";
}

/** The existing accessibility filter tags implied by the form's answers. */
export function tagsFromForm(input: {
  wheelchair: string;
  facilities: readonly string[];
  priceKind: string;
}): AccessibilityTag[] {
  const tags: AccessibilityTag[] = [];
  if (input.wheelchair === "full") tags.push("wheelchair");
  if (input.facilities.includes("baby_changing")) tags.push("changing");
  if (input.facilities.includes("buggy_access")) tags.push("pushchair");
  if (input.facilities.includes("quiet_space")) tags.push("quiet");
  if (input.priceKind === "free") tags.push("free");
  return tags;
}

export type ContactForm = {
  name: string;
  email: string;
  phone: string;
  website: string;
  hideName: boolean;
  hideEmail: boolean;
  hidePhone: boolean;
  hideWebsite: boolean;
};

export const EMPTY_CONTACT: ContactForm = {
  name: "",
  email: "",
  phone: "",
  website: "",
  hideName: false,
  hideEmail: true,
  hidePhone: false,
  hideWebsite: false,
};

/** What the public may see: fields the organiser chose to hide are dropped. */
export function publicContact(contact: Partial<ContactForm> | null | undefined): PublicContact | undefined {
  if (!contact) return undefined;
  const out: PublicContact = {};
  if (contact.name && !contact.hideName) out.name = contact.name;
  if (contact.email && !contact.hideEmail) out.email = contact.email;
  if (contact.phone && !contact.hidePhone) out.phone = contact.phone;
  if (contact.website && !contact.hideWebsite) out.website = contact.website;
  return Object.keys(out).length > 0 ? out : undefined;
}

export const MAX_TITLE = 80;
export const MAX_DESCRIPTION = 2000;
export const NOTES_PLACEHOLDER =
  "Tell us about any other facilities or access arrangements, such as special wheelchair spaces, quiet times or sign language.";
export const POINTS_HELPER =
  "The more detail, the better. Add entrances, parking, meeting points and wheelchair spaces.";
export const MYSELF_SAFETY_NOTE = "Meet in a public place. Don't pin your home address.";
export const VALIDATION = {
  title: "Please add a title.",
  location: "Please choose a location.",
  endBeforeStart: "The end time must be after the start time.",
} as const;
