import { HomeDiscovery } from "@/components/home/HomeDiscovery";
import { AppShell } from "@/components/layout/AppShell";

export default function HomePage() {
  return (
    <AppShell>
      <HomeDiscovery mode="home" />
    </AppShell>
  );
}
