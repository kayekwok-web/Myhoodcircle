"use client";

import { Bell } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

export function NotificationBell({ className }: { className?: string }) {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await fetch("/api/notifications");
        const data = (await res.json()) as { unread?: number };
        if (!cancelled) setUnread(Number(data.unread ?? 0));
      } catch {
        if (!cancelled) setUnread(0);
      }
    }
    void load();
    const id = window.setInterval(() => void load(), 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [pathname]);

  const active =
    pathname === "/notifications" || pathname.startsWith("/notifications/");

  return (
    <Link
      href="/notifications"
      className={cn(
        "relative inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition",
        active
          ? "bg-[#E8F4F4] text-[#167C80]"
          : "text-[#4A5C5D] hover:bg-[#F0F7F7] hover:text-[#14383A]",
        className,
      )}
      aria-label={
        unread > 0
          ? `Notifications, ${unread} unread`
          : "Notifications"
      }
    >
      <Bell className="size-4" />
      <span className="hidden sm:inline">Updates</span>
      {unread > 0 && (
        <span className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F28C5B] px-1 text-[10px] font-bold text-white sm:static sm:ml-0.5">
          {unread > 99 ? "99+" : unread}
        </span>
      )}
    </Link>
  );
}
