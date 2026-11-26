import type { Metadata } from "next";
import { CouponFormScreen } from "@/components/forms/CouponFormScreen";

export const metadata: Metadata = {
  title: "Edit coupon | My Hood Circle",
  robots: { index: false, follow: false },
};

export default async function EditCouponPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <CouponFormScreen mode="edit" couponId={id} />;
}
