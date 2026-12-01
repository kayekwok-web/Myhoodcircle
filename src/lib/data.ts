import type { Activity, Category, Coupon, Organisation } from "@/lib/types";

export const categories: Category[] = [
  { id: "cat-sport", name: "Sports & games", slug: "sports-games" },
  { id: "cat-music", name: "Music & performance", slug: "music-performance" },
  { id: "cat-arts", name: "Arts & crafts", slug: "arts-crafts" },
  { id: "cat-markets", name: "Markets & festivals", slug: "markets-festivals" },
  { id: "cat-family", name: "Kids & family", slug: "kids-family" },
  { id: "cat-nature", name: "Walks & outdoors", slug: "walks-outdoors" },
  { id: "cat-community", name: "Community & volunteering", slug: "community-volunteering" },
  { id: "cat-food", name: "Food & drink", slug: "food-drink" },
  { id: "cat-education", name: "Workshops & learning", slug: "workshops-learning" },
  { id: "cat-other", name: "Other", slug: "other" },
];

export const organisations: Organisation[] = [];

export const activities: Activity[] = [];

export const coupons: Coupon[] = [];

export function getActivityByIdOrSlug(idOrSlug: string): Activity | undefined {
  return activities.find((a) => a.id === idOrSlug || a.slug === idOrSlug);
}

export function activityPath(activity: Activity): string {
  return `/activities/${activity.slug}`;
}

export function categoryName(id: string): string {
  return categories.find((c) => c.id === id)?.name ?? "Other";
}

export function getCouponByIdOrSlug(idOrSlug: string): Coupon | undefined {
  return coupons.find((c) => c.id === idOrSlug || c.slug === idOrSlug);
}

export function couponPath(coupon: Coupon): string {
  return `/coupons/${coupon.slug}`;
}
