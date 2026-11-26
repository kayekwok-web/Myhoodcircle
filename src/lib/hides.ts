import type { Activity, Coupon } from "@/lib/types";

export type HideKind = "activity" | "coupon" | "activity_org" | "coupon_org";

export const HIDE_KINDS: readonly HideKind[] = [
  "activity",
  "coupon",
  "activity_org",
  "coupon_org",
];

export interface HideEntry {
  kind: HideKind;
  targetId: string;
  label: string;
}

export function hideKey(kind: HideKind, targetId: string): string {
  return `${kind}:${targetId}`;
}

/** Stable organiser id for a coupon, including seed coupons without an owner. */
export function couponOrganiserId(coupon: Coupon): string {
  return (
    coupon.organiserId ??
    coupon.organiserSlug ??
    `merchant:${coupon.merchantName.trim().toLowerCase()}`
  );
}

export function isActivityHidden(
  hidden: ReadonlySet<string>,
  activity: Pick<Activity, "id" | "organisationId">,
): boolean {
  return (
    hidden.has(hideKey("activity", activity.id)) ||
    hidden.has(hideKey("activity_org", activity.organisationId))
  );
}

export function isCouponHidden(
  hidden: ReadonlySet<string>,
  coupon: Coupon,
): boolean {
  return (
    hidden.has(hideKey("coupon", coupon.id)) ||
    hidden.has(hideKey("coupon_org", couponOrganiserId(coupon)))
  );
}
