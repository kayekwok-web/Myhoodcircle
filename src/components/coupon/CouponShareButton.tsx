"use client";

import { ShareButton } from "@/components/ui/ShareButton";

export function CouponShareButton({
  title,
  path,
  variant,
}: {
  title: string;
  path: string;
  variant: "card" | "detail";
}) {
  return (
    <ShareButton
      title={title}
      path={path}
      variant={variant}
      label={variant === "card" ? "Share coupon" : "Share coupon link"}
    />
  );
}
