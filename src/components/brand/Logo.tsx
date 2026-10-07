import Link from "next/link";
import { cn } from "@/lib/utils";

export function Logo({
  className,
  compact = false,
}: {
  className?: string;
  compact?: boolean;
}) {
  return (
    <Link
      href="/"
      className={cn("inline-flex items-center gap-2.5 text-[#167C80]", className)}
      aria-label="My Hood Circle home"
    >
      <svg
        width={compact ? 36 : 44}
        height={compact ? 36 : 44}
        viewBox="0 0 44 44"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="22"
          cy="22"
          r="18"
          stroke="#167C80"
          strokeWidth="3.5"
          strokeLinecap="round"
          strokeDasharray="8 6"
        />
        <circle cx="22" cy="22" r="6" fill="#F28C5B" />
      </svg>
      {!compact && (
        <span className="leading-tight">
          <span className="block font-[family-name:var(--font-display)] text-xl font-bold tracking-tight text-[#167C80]">
            My Hood Circle
          </span>
          <span className="block text-xs font-medium text-[#5A6A6B]">
            Local discovery
          </span>
        </span>
      )}
    </Link>
  );
}
