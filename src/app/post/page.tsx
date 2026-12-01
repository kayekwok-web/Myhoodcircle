import { ArrowRight, CalendarPlus, Ticket } from "lucide-react";
import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import { OrganiserHideWarning } from "@/components/organiser/OrganiserHideWarning";
import { ownHideWarningCount } from "@/lib/hide-warning";

const choices = [
  {
    href: "/activities/new",
    title: "Create an activity",
    body: "Share something happening near you. Got a coupon for it? Attach it. No coupon? Post the activity on its own.",
    cta: "Create an activity",
    icon: CalendarPlus,
  },
  {
    href: "/coupons/new",
    title: "Create a coupon",
    body: "For restaurants and businesses with no activity to promote. Just post the coupon.",
    cta: "Create a coupon",
    icon: Ticket,
  },
] as const;

export default async function PostPage() {
  const hiddenBy = await ownHideWarningCount();
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="space-y-2">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Post
          </h1>
          <p className="text-xs text-[#5A6A6B]">What would you like to post?</p>
        </header>

        {hiddenBy !== null && <OrganiserHideWarning count={hiddenBy} />}

        <ul className="grid gap-4 sm:grid-cols-2">
          {choices.map(({ href, title, body, cta, icon: Icon }) => (
            <li key={href} className="flex flex-col">
              <Link
                href={href}
                className="group flex h-full flex-col gap-3 rounded-2xl border border-[#D7E4E5] bg-white/90 p-5 shadow-[0_8px_24px_rgba(22,124,128,0.06)] transition hover:border-[#167C80]/50 hover:shadow-[0_10px_28px_rgba(22,124,128,0.12)]"
              >
                <span className="inline-flex size-11 items-center justify-center rounded-xl bg-[#E8F4F4] text-[#167C80]">
                  <Icon className="size-5" aria-hidden />
                </span>
                <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#14383A]">
                  {title}
                </h2>
                <p className="flex-1 text-sm text-[#4A5C5D]">{body}</p>
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#167C80]">
                  {cta}
                  <ArrowRight
                    className="size-4 transition group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </span>
              </Link>
              {href === "/activities/new" && (
                <p className="px-1 pt-2 text-[11px] leading-4 text-[#8A9798]">
                  <a
                    href="mailto:organizer@myhoodcircle.com"
                    className="text-[#8A9798] hover:underline"
                  >
                    organizer@myhoodcircle.com
                  </a>
                </p>
              )}
            </li>
          ))}
        </ul>
      </div>
    </AppShell>
  );
}
