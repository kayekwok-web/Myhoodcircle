import { ActivityFormScreen } from "@/components/forms/ActivityFormScreen";

export default async function CreateActivityPage({
  searchParams,
}: {
  searchParams: Promise<{ reuse?: string | string[] }>;
}) {
  const { reuse } = await searchParams;
  const reuseId = typeof reuse === "string" && reuse ? reuse : undefined;
  return <ActivityFormScreen mode="create" reuseId={reuseId} />;
}
