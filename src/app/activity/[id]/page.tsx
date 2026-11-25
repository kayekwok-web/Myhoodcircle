import { permanentRedirect } from "next/navigation";
import { activityPath } from "@/lib/data";
import { resolveActivity } from "@/lib/resolve-activity";

/** Legacy `/activity/...` URLs redirect to `/activities/...`. */
export default async function LegacyActivityRedirect({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const activity = await resolveActivity(id);
  if (activity) {
    permanentRedirect(activityPath(activity));
  }
  permanentRedirect(`/activities/${encodeURIComponent(id)}`);
}
