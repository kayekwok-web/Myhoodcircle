export interface PromoBanner {
  id: string;
  title: string;
  subtitle: string;
  href: string;
  /** Paid placement — must show Sponsored / Advertisement label */
  sponsored: boolean;
  /** Tailwind-friendly background accent */
  tone: "teal" | "orange" | "cream";
}

/** Local promotional / sponsored placements for Home Section A. */
export const promoBanners: PromoBanner[] = [
  {
    id: "bnr-1",
    title: "This weekend in Wymondham",
    subtitle: "Markets, music and family activities near you",
    href: "/activities",
    sponsored: false,
    tone: "teal",
  },
  {
    id: "bnr-2",
    title: "Market Cross Café — hot chocolate £1",
    subtitle: "Ongoing coupon for MHC visitors",
    href: "/coupons",
    sponsored: true,
    tone: "orange",
  },
  {
    id: "bnr-3",
    title: "Create an activity",
    subtitle: "Post something nearby under your personal or business name",
    href: "/activities/new",
    sponsored: false,
    tone: "cream",
  },
  {
    id: "bnr-4",
    title: "Local Buzz",
    subtitle: "Seven UK feel-good stories — nearest first",
    href: "/local-buzz",
    sponsored: false,
    tone: "teal",
  },
];
