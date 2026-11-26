import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

export function RelatedItemLink({
  heading,
  title,
  subtitle,
  href,
  icon,
}: {
  heading: string;
  title: string;
  subtitle?: string;
  href: string;
  icon: ReactNode;
}) {
  return (
    <section aria-label={heading}>
      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
        {heading}
      </h2>
      <Link
        href={href}
        className="flex items-center gap-3 rounded-2xl border border-[#E3EEEE] bg-white p-4 shadow-[0_8px_24px_rgba(22,124,128,0.05)] transition hover:border-[#167C80]/40"
      >
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-[#FFF1E8] text-[#F28C5B]">
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold text-[#14383A]">{title}</span>
          {subtitle && (
            <span className="block text-xs text-[#5A6A6B]">{subtitle}</span>
          )}
        </span>
        <ArrowRight className="size-4 shrink-0 text-[#167C80]" aria-hidden />
      </Link>
    </section>
  );
}
