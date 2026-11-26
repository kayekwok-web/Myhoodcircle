/**
 * SEND = special educational needs and disabilities.
 *
 * none     no particular SEND provision
 * welcome  open to children with SEND and to other children too
 * only     for children with SEND only
 */
export type SendAccess = "none" | "welcome" | "only";

export const SEND_ACCESS_VALUES: readonly SendAccess[] = ["none", "welcome", "only"];
export const DEFAULT_SEND_ACCESS: SendAccess = "none";

export function isSendAccess(value: unknown): value is SendAccess {
  return typeof value === "string" && (SEND_ACCESS_VALUES as readonly string[]).includes(value);
}

export const SEND_ACCESS_OPTIONS: ReadonlyArray<{
  id: SendAccess;
  label: string;
  hint: string;
}> = [
  { id: "none", label: "No SEND focus", hint: "Open to everyone, with no particular SEND provision." },
  { id: "welcome", label: "SEND welcome", hint: "Open to children with SEND and to other children too." },
  { id: "only", label: "SEND only", hint: "For children with SEND only." },
];

/** Text for the badge on cards and detail pages; null when there is nothing to show. */
export function sendBadgeLabel(access: SendAccess | undefined): string | null {
  if (access === "welcome") return "SEND welcome";
  if (access === "only") return "SEND only";
  return null;
}

/** Longer line for the detail page. */
export function sendBadgeHint(access: SendAccess | undefined): string | null {
  if (access === "welcome") return "Open to children with SEND and to other children too.";
  if (access === "only") return "For children with SEND only.";
  return null;
}

/** The two filter choices. Each is independent; picking both shows either. */
export type SendChoice = "only" | "welcome";
export const SEND_FILTER_OPTIONS: ReadonlyArray<{ id: SendChoice; label: string }> = [
  { id: "only", label: "SEND only" },
  { id: "welcome", label: "SEND welcome" },
];

/**
 * Empty choice list = no SEND filter. Rule: "SEND only" matches activities marked
 * only, "SEND welcome" matches strictly those marked welcome (an "only" activity
 * is not open to other children, so it does not count as "welcome").
 */
export function matchesSendChoices(
  access: SendAccess | undefined,
  choices: readonly SendChoice[],
): boolean {
  if (choices.length === 0) return true;
  const a = access ?? DEFAULT_SEND_ACCESS;
  return a !== "none" && choices.includes(a);
}
