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
    title: "Suggest an activity",
    subtitle: "Tell MHC about something nearby — we’ll find the organiser",
    href: "/post",
    sponsored: false,
    tone: "cream",
  },
];
