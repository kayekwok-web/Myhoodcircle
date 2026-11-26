import type { Metadata } from "next";
import { ScheduleView } from "@/components/schedule/ScheduleView";

export const metadata: Metadata = {
  title: "My schedule | My Hood Circle",
  robots: { index: false, follow: false },
};

export default function SchedulePage() {
  return <ScheduleView />;
}
