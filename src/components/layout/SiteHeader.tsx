"use client";

import { CalendarDays, Heart, Menu, PenSquare, User, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { cn } from "@/lib/utils";

const primaryNav = [
  { href: "/", label: "Home" },
  { href: "/activities", label: "Activities" },
  { href: "/coupons", label: "Coupons" },
  { href: "/local-buzz", label: "Local Buzz" },
] as const;

const utilityNav = [
  { href: "/account/schedule", label: "My schedule", icon: CalendarDays },
  { href: "/account/saved", label: "My saved", icon: Heart },
  { href: "/account", label: "Account", icon: User },
  { href: "/post", label: "Post", icon: PenSquare },
] as const;

function navActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  if (href === "/account") {
    return (
      pathname === href ||
      (pathname.startsWith(`${href}/`) &&
        !pathname.startsWith("/account/schedule") &&
        !pathname.startsWith("/account/saved"))
    );
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [isOrganiser, setIsOrganiser] = useState<boolean | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/auth/me", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { user?: { role?: string } | null }) => {
        if (!cancelled) setIsOrganiser(data.user?.role === "organiser");
      })
      .catch(() => {
        if (!cancelled) setIsOrganiser(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const utility = utilityNav.filter((item) => {
    if (item.href === "/account/schedule") return isOrganiser === true;
    if (item.href === "/account/saved") return isOrganiser === false;
    return true;
  });

  return (
    <header className="sticky top-0 z-50 border-b border-[#D7E4E5]/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:h-16 sm:px-6">
        <Logo compact className="shrink-0" />

        <nav
          className="ml-2 hidden items-center gap-1 md:flex"
          aria-label="Primary"
        >
          {primaryNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "rounded-lg px-3 py-2 text-sm font-semibold transition",
                navActive(pathname, item.href)
                  ? "bg-[#E8F4F4] text-[#167C80]"
                  : "text-[#4A5C5D] hover:bg-[#F0F7F7] hover:text-[#14383A]",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="ml-auto hidden items-center gap-1 md:flex">
          {utility.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition",
                navActive(pathname, href)
                  ? "bg-[#E8F4F4] text-[#167C80]"
                  : "text-[#4A5C5D] hover:bg-[#F0F7F7] hover:text-[#14383A]",
              )}
            >
              <Icon className="size-4" />
              {label}
            </Link>
          ))}
        </div>

        <div className="ml-auto flex items-center gap-1 md:hidden">
          <button
            type="button"
            className="inline-flex size-10 items-center justify-center rounded-lg text-[#14383A] hover:bg-[#F0F7F7]"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>

      {open && (
        <nav
          id="mobile-nav"
          className="border-t border-[#E3EEEE] bg-white px-4 py-3 md:hidden"
          aria-label="Mobile"
        >
          <ul className="grid gap-1">
            {[
              ...primaryNav,
              ...utility,
            ].map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "block rounded-lg px-3 py-2.5 text-sm font-semibold",
                    navActive(pathname, item.href)
                      ? "bg-[#E8F4F4] text-[#167C80]"
                      : "text-[#14383A] hover:bg-[#F0F7F7]",
                  )}
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
}
