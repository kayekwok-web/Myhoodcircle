import Link from "next/link";
import { CONTACT_ADDRESSES, GENERAL_EMAIL } from "@/lib/contact";

export function SiteFooter() {
  return (
    <footer
      data-testid="site-footer"
      className="relative border-t border-[#E3EEEE] bg-white/70"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-[#4A5C5D] sm:px-6">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
          <p className="font-semibold text-[#14383A]">
            My Hood Circle would love to hear from you via{" "}
            <a
              href={`mailto:${GENERAL_EMAIL}`}
              className="text-[#167C80] hover:underline"
            >
              {GENERAL_EMAIL}
            </a>
          </p>
          <p className="shrink-0 text-right text-[11px] leading-4 text-[#8A9798] sm:pt-0.5">
            61 Bridge Street, Kington, HR5 3DJ
          </p>
        </div>
        <ul className="flex flex-wrap gap-x-5 gap-y-1">
          {CONTACT_ADDRESSES.map((c) => (
            <li key={c.id}>
              <span className="text-[#5A6A6B]">{c.label}: </span>
              <a
                href={`mailto:${c.email}`}
                className="inline-flex min-h-10 items-center font-semibold text-[#167C80] hover:underline"
              >
                {c.email}
              </a>
            </li>
          ))}
        </ul>
        <nav aria-label="Legal" className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
          <Link href="/terms" className="inline-flex min-h-10 items-center font-normal text-[#6B7C7D] hover:underline">
            Terms
          </Link>
          <Link href="/privacy" className="inline-flex min-h-10 items-center font-normal text-[#6B7C7D] hover:underline">
            Privacy
          </Link>
          <Link href="/cookies" className="inline-flex min-h-10 items-center font-normal text-[#6B7C7D] hover:underline">
            Cookies
          </Link>
        </nav>
      </div>
    </footer>
  );
}
