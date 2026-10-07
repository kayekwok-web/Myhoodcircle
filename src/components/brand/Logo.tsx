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
      className={cn("inline-flex items-center", className)}
      aria-label="My Hood Circle home"
    >
      {/* Official SVG wordmark — sharper than the rasterized chat upload */}
      <img
        src="/brand/logo.svg"
        alt="My Hood Circle"
        width={compact ? 120 : 168}
        height={compact ? 58 : 80}
        className={cn(
          "h-auto w-auto object-contain object-left",
          compact ? "max-h-9" : "max-h-12",
        )}
      />
    </Link>
  );
}
