import { CookieNotice } from "@/components/legal/CookieNotice";
import { HiddenProfileGate } from "@/components/organiser/HiddenProfileGate";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-full flex-1 flex-col bg-[linear-gradient(180deg,#F7FBFA_0%,#FFFFFF_38%)]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(circle_at_18%_0%,rgba(22,124,128,0.10),transparent_55%),radial-gradient(circle_at_92%_8%,rgba(242,140,91,0.12),transparent_42%)]" />
      <SiteHeader />
      <div className="relative mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </div>
      <SiteFooter />
      <CookieNotice />
      <HiddenProfileGate />
    </div>
  );
}
