import { HomeDiscovery } from "@/components/home/HomeDiscovery";
import { AppShell } from "@/components/layout/AppShell";
import { Logo } from "@/components/brand/Logo";

export default function ActivitiesPage() {
  return (
    <AppShell>
      <header className="mb-2">
        <Logo compact />
      </header>
      <HomeDiscovery title="Activities" showBrand={false} mode="full" />
    </AppShell>
  );
}
