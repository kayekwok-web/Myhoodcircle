import { coupons } from "@/lib/data";
import type { Coupon } from "@/lib/types";

export const MAX_ORGANISER_LINKS = 10;

export interface OrganiserLink {
  label: string;
  url: string;
}

export interface OrganiserProfile {
  slug: string;
  name: string;
  bio: string;
  links: OrganiserLink[];
  avatarUrl?: string | null;
  /** Verified email domain the organiser chose to show, e.g. "council.gov.uk". */
  domain?: string | null;
}

/**
 * Demo profiles standing in for each organiser's own registration details.
 * Replace with the real registered data before launch.
 */
export const organiserProfiles: OrganiserProfile[] = [
  {
    slug: "market-cross-cafe",
    name: "Market Cross Café",
    bio: "Independent café by the Market Cross in Wymondham serving coffee, hot chocolate and home baking.",
    links: [
      { label: "Website", url: "https://example.com/market-cross-cafe" },
      { label: "Instagram", url: "https://example.com/market-cross-cafe/instagram" },
      { label: "Facebook", url: "https://example.com/market-cross-cafe/facebook" },
    ],
  },
  {
    slug: "wymondham-heritage",
    name: "Wymondham Heritage",
    bio: "Local heritage group sharing the history of Wymondham through trails, maps and walks.",
    links: [
      { label: "Website", url: "https://example.com/wymondham-heritage" },
      { label: "Facebook", url: "https://example.com/wymondham-heritage/facebook" },
    ],
  },
];

export function getOrganiserBySlug(slug: string): OrganiserProfile | undefined {
  return organiserProfiles.find((o) => o.slug === slug);
}

export function organiserPath(slug: string): string {
  return `/organisers/${slug}`;
}

export function couponsByOrganiser(slug: string): Coupon[] {
  return coupons.filter((c) => c.organiserSlug === slug);
}
