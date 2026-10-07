import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { Logo } from "@/components/brand/Logo";
export default function NotFound() {
  return (
    <AppShell>
      <div className="space-y-5">
        <Logo />
        <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
          Page not found
        </h1>
        <p className="text-sm text-[#5A6A6B]">
          That activity or link may have moved. Try discovering something nearby
          instead.
        </p>
        <Link
          href="/"
          className="inline-flex h-9 items-center justify-center rounded-lg bg-[#167C80] px-3 text-sm font-medium text-white hover:bg-[#126568]"
        >
          Back to Home
        </Link>
      </div>
    </AppShell>
  );
}
