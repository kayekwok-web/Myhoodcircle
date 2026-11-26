export const MAX_DISPLAY_NAME = 60;
export const MAX_BIO = 300;

/** Languages the app has translated copy for. Only English exists today. */
export const SUPPORTED_LANGUAGES = [{ code: "en", label: "English" }] as const;
export const DEFAULT_LANGUAGE = "en";

export function isSupportedLanguage(code: unknown): code is string {
  return SUPPORTED_LANGUAGES.some((l) => l.code === code);
}

// Control characters, zero-width characters and bidi overrides (used to spoof text).
const INVISIBLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g;

export function cleanName(input: string): string {
  return input.replace(INVISIBLE, "").replace(/\s+/g, " ").trim();
}

export function cleanBio(input: string): string {
  return input
    .replace(/\r\n?/g, "\n")
    .replace(INVISIBLE, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export type ProfileUpdate = { displayName: string; bio: string; language: string };

/** Plain text only: the UI renders these as text, never as HTML. */
export function parseProfileBody(
  body: unknown,
): { ok: true; value: ProfileUpdate } | { ok: false; error: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  if (
    typeof b.displayName !== "string" ||
    typeof b.bio !== "string" ||
    (b.language !== undefined && typeof b.language !== "string")
  ) {
    return { ok: false, error: "Invalid profile details." };
  }
  const displayName = cleanName(b.displayName);
  if (!displayName) return { ok: false, error: "Enter a display name." };
  if (displayName.length > MAX_DISPLAY_NAME) {
    return { ok: false, error: `Name must be ${MAX_DISPLAY_NAME} characters or fewer.` };
  }
  const bio = cleanBio(b.bio);
  if (bio.length > MAX_BIO) {
    return { ok: false, error: `Bio must be ${MAX_BIO} characters or fewer.` };
  }
  const language = b.language ?? DEFAULT_LANGUAGE;
  if (!isSupportedLanguage(language)) {
    return { ok: false, error: "That language isn't supported yet." };
  }
  return { ok: true, value: { displayName, bio, language } };
}

export function initialsFor(name: string): string {
  const parts = cleanName(name).split(" ").filter(Boolean);
  if (parts.length === 0) return "?";
  const first = Array.from(parts[0])[0] ?? "";
  const last = parts.length > 1 ? (Array.from(parts[parts.length - 1])[0] ?? "") : "";
  return (first + last).toUpperCase();
}
