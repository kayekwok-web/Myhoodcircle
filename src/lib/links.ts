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
