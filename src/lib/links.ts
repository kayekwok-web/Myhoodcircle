import type { LinkType, UsefulLink } from "@/lib/types";

const defaults: Record<LinkType, string> = {
  event_website: "Event website",
  event_map: "Event map",
  booking: "Booking / Tickets",
  more_info: "More information",
  other: "Other",
};

export function linkLabel(link: UsefulLink): string {
  return link.label?.trim() || defaults[link.type];
}

const MAX_URL_LENGTH = 2048;

/** Control characters, all whitespace, and zero-width / BOM characters. */
const HIDDEN_CHARS = /[\u0000-\u001F\u007F-\u009F\s\u00AD\u180E\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060-\u2064\uFEFF]/g;

/**
 * The one place user-supplied links are validated. Strips control characters
 * and whitespace tricks (e.g. "java\tscript:"), then accepts only http(s).
 * Returns the normalised URL, or null when the value is not a safe web link.
 */
export function safeHttpUrl(url: string | null | undefined): string | null {
  if (typeof url !== "string") return null;
  const cleaned = url.replace(HIDDEN_CHARS, "");
  if (!cleaned || cleaned.length > MAX_URL_LENGTH) return null;
  if (!/^https?:\/\//i.test(cleaned)) return null;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (!parsed.hostname) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/** Use for every user-controlled href at render time; undefined means "do not link". */
export function safeHref(url: string | null | undefined): string | undefined {
  return safeHttpUrl(url) ?? undefined;
}

export const SAFE_LINK_REL = "noopener noreferrer";
