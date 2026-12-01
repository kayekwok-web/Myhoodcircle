import Link from "next/link";
import { GENERAL_EMAIL } from "@/lib/contact";

const muted = "text-[11px] leading-4 text-[#8A9798]";

export function SiteFooter() {
  return (
    <footer
      data-testid="site-footer"
      className="relative border-t border-[#E3EEEE] bg-white/70"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-1 px-4 py-6 text-center sm:px-6">
        <nav aria-label="Legal" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
          <Link href="/terms" className={`inline-flex min-h-10 items-center font-normal hover:underline ${muted}`}>
            Terms
          </Link>
          <Link href="/privacy" className={`inline-flex min-h-10 items-center font-normal hover:underline ${muted}`}>
            Privacy
          </Link>
          <Link href="/cookies" className={`inline-flex min-h-10 items-center font-normal hover:underline ${muted}`}>
            Cookies
          </Link>
        </nav>
        <div className="h-4" aria-hidden />
        <p className={muted}>My Hood Circle</p>
        <div className="h-4" aria-hidden />
        <p className={muted}>
          <a href={`mailto:${GENERAL_EMAIL}`} className="text-[#8A9798] hover:underline">
            {GENERAL_EMAIL}
          </a>
        </p>
        <p className={muted}>61 Bridge Street, Kington, HR5 3DJ</p>
      </div>
    </footer>
  );
}
