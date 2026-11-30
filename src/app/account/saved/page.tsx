import type { Metadata } from "next";
import { ScheduleView } from "@/components/schedule/ScheduleView";

export const metadata: Metadata = {
  title: "My saved | My Hood Circle",
  robots: { index: false, follow: false },
};

export default function SavedPage() {
  return <ScheduleView savedOnly />;
}
