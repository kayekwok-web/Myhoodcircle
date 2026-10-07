import { HomeDiscovery } from "@/components/home/HomeDiscovery";
import { AppShell } from "@/components/layout/AppShell";

export default function ActivitiesPage() {
  return (
    <AppShell>
      <HomeDiscovery title="Activities" mode="full" />
    </AppShell>
  );
}
