import Image from "next/image";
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
      className={cn("inline-flex items-center gap-2.5", className)}
      aria-label="My Hood Circle home"
    >
      <Image
        src="/brand/logo.png"
        alt="My Hood Circle"
        width={compact ? 120 : 168}
        height={compact ? 58 : 80}
        priority
        className={cn(
          "h-auto w-auto object-contain object-left",
          compact ? "max-h-9" : "max-h-12",
        )}
      />
      {!compact && (
        <span className="sr-only">My Hood Circle — local discovery</span>
      )}
    </Link>
  );
}
