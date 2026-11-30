import type { AccessibilityTag } from "@/lib/types";

export const ACCESSIBILITY_LABELS: Record<AccessibilityTag, string> = {
  free: "Free",
  family: "Family",
  walking_independently: "Walking independently",
  wheelchair: "Wheelchair accessible",
  pushchair: "Pushchair friendly",
  indoor: "Indoor",
  outdoor: "Outdoor",
  quiet: "Quiet / low sensory",
  baby_friendly: "Baby friendly",
  parking: "Parking",
  changing: "Changing facilities",
  dogs_welcome: "Dogs welcome",
  drop_in: "Drop in",
  free_parking: "Free parking",
};

export function accessibilityLabel(tag: AccessibilityTag): string {
  return ACCESSIBILITY_LABELS[tag] ?? tag;
}
