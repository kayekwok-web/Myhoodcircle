import { BottomNav } from "@/components/layout/BottomNav";

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-full flex-1 flex-col bg-[linear-gradient(180deg,#F7FBFA_0%,#FFFFFF_42%)]">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(circle_at_20%_0%,rgba(22,124,128,0.12),transparent_55%),radial-gradient(circle_at_90%_10%,rgba(242,140,91,0.14),transparent_40%)]" />
      <div className="relative mx-auto flex w-full max-w-lg flex-1 flex-col px-4 pb-24 pt-4 sm:px-5">
        {children}
      </div>
      <BottomNav />
    </div>
  );
}
