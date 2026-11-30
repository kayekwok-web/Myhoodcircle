import { CouponFormScreen } from "@/components/forms/CouponFormScreen";

export default async function CreateCouponPage({
  searchParams,
}: {
  searchParams: Promise<{ copy?: string | string[] }>;
}) {
  const { copy } = await searchParams;
  const copyId = typeof copy === "string" && copy ? copy : undefined;
  return <CouponFormScreen mode="create" copyId={copyId} />;
}
