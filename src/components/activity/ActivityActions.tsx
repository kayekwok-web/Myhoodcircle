"use client";

import { HideButton } from "@/components/hide/HideButton";
import { ReportButton } from "@/components/hide/ReportButton";
import { HeartButton } from "@/components/ui/HeartButton";
import { ShareButton } from "@/components/ui/ShareButton";
import type { Activity } from "@/lib/types";

export function ActivityActions({
  activity,
  path,
}: {
  activity: Activity;
  path: string;
}) {
  return (
    <div className="flex flex-col items-end gap-1">
      <div className="flex gap-2">
        <HeartButton
          favouriteKey={`activity:${activity.id}`}
          label={activity.name}
        />
        <ShareButton
          title={activity.name}
          path={path}
          variant="detail"
          label="Share activity link"
        />
        <HideButton
          kind="activity"
          itemId={activity.id}
          organiserId={activity.organisationId}
          organiserName={activity.organisationName}
        />
        <ReportButton kind="activity" itemId={activity.id} />
      </div>
    </div>
  );
}
