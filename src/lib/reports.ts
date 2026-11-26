import "server-only";
import { sql } from "@/lib/db";

export async function insertActivityReport(input: {
  activityId: string;
  activitySlug: string;
  activityName: string;
  userId: string | null;
  reason: string;
  details: string;
}): Promise<void> {
  await sql(
    `insert into activity_reports
      (activity_id, activity_slug, activity_name, user_id, reason, details)
     values ($1, $2, $3, $4, $5, $6)`,
    [
      input.activityId,
      input.activitySlug.slice(0, 200),
      input.activityName.slice(0, 300),
      input.userId,
      input.reason,
      input.details.slice(0, 2000),
    ],
  );
}

export async function insertCouponReport(input: {
  couponId: string;
  couponTitle: string;
  userId: string | null;
  reason: string;
  details: string;
}): Promise<void> {
  await sql(
    `insert into coupon_reports (coupon_id, coupon_title, user_id, reason, details)
     values ($1, $2, $3, $4, $5)`,
    [
      input.couponId,
      input.couponTitle.slice(0, 300),
      input.userId,
      input.reason,
      input.details.slice(0, 2000),
    ],
  );
}
