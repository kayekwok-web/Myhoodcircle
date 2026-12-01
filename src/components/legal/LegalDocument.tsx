import type { ReactNode } from "react";
import { AppShell } from "@/components/layout/AppShell";

export function LegalDocument({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <AppShell>
      <article className="mx-auto max-w-3xl space-y-6">
        <header className="space-y-2">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            {title}
          </h1>
          <p className="text-sm text-[#5A6A6B]">Last updated {updated}</p>
        </header>
        <div className="space-y-5 text-sm leading-6 text-[#14383A] [&_h2]:font-[family-name:var(--font-display)] [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-[#14383A] [&_a]:font-semibold [&_a]:text-[#167C80] [&_a]:underline [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-5">
          {children}
        </div>
        <p className="pt-10 text-right text-[11px] font-normal leading-4 text-[#9AA8A9]">
          Man Kit Kwok
        </p>
      </article>
    </AppShell>
  );
}
