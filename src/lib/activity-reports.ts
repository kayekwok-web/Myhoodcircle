import "server-only";
import { sql } from "@/lib/db";

export const REPORT_REASONS = [
  "wrong_info",
  "spam",
  "inappropriate",
  "dead_link",
  "other",
] as const;

export type ReportReason = (typeof REPORT_REASONS)[number];

export function isReportReason(value: unknown): value is ReportReason {
  return (
    typeof value === "string" &&
    (REPORT_REASONS as readonly string[]).includes(value)
  );
}

export async function insertActivityReport(input: {
  activityId: string;
  activitySlug: string;
  activityName: string;
  userId: string | null;
  reason: ReportReason;
  details: string;
}): Promise<{ id: string }> {
  const rows = await sql<{ id: string }>(
    `insert into activity_reports
      (activity_id, activity_slug, activity_name, user_id, reason, details)
     values ($1, $2, $3, $4, $5, $6)
     returning id`,
    [
      input.activityId,
      input.activitySlug.slice(0, 200),
      input.activityName.slice(0, 300),
      input.userId,
      input.reason,
      input.details.slice(0, 2000),
    ],
  );
  const id = rows[0]?.id;
  if (!id) throw new Error("Could not save report.");
  return { id };
}
