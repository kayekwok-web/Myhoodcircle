"use client";

import { Heart, Home, Share2, Ticket, CalendarDays } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const items = [
  { href: "/", label: "Home", icon: Home },
  { href: "/activities", label: "Activities", icon: CalendarDays },
  { href: "/coupons", label: "Coupons", icon: Ticket },
  { href: "/share", label: "Share", icon: Share2 },
  { href: "/saved", label: "Saved", icon: Heart },
];

export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t border-[#D7E4E5] bg-white/95 backdrop-blur-md"
      aria-label="Primary"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5 px-1 pb-[env(safe-area-inset-bottom)]">
        {items.map(({ href, label, icon: Icon }) => {
          const active =
            href === "/"
              ? pathname === "/"
              : pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link
                href={href}
                className={cn(
                  "flex flex-col items-center gap-0.5 px-1 py-2.5 text-[11px] font-medium transition-colors",
                  active ? "text-[#167C80]" : "text-[#6B7C7D] hover:text-[#167C80]",
                )}
              >
                <Icon
                  className={cn("size-5", active && "fill-[#167C80]/10")}
                  strokeWidth={active ? 2.4 : 2}
                />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
