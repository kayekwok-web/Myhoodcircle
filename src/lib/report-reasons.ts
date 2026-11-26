export type ReportKind = "activity" | "coupon";

export const REPORT_REASONS: Record<
  ReportKind,
  { value: string; label: string }[]
> = {
  activity: [
    { value: "wrong_info", label: "Wrong information" },
    { value: "spam", label: "Spam" },
    { value: "inappropriate", label: "Inappropriate" },
    { value: "dead_link", label: "Broken link" },
    { value: "other", label: "Something else" },
  ],
  coupon: [
    { value: "wrong_info", label: "Wrong information" },
    { value: "spam", label: "Spam" },
    { value: "inappropriate", label: "Inappropriate" },
    { value: "other", label: "Something else" },
  ],
};

export function isReportReason(kind: ReportKind, value: unknown): value is string {
  return (
    typeof value === "string" &&
    REPORT_REASONS[kind].some((r) => r.value === value)
  );
}
