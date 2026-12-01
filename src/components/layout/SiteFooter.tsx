import Link from "next/link";
import { CONTACT_ADDRESSES, GENERAL_EMAIL } from "@/lib/contact";

export function SiteFooter() {
  return (
    <footer
      data-testid="site-footer"
      className="relative border-t border-[#E3EEEE] bg-white/70"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 text-sm text-[#4A5C5D] sm:px-6">
        <p className="font-semibold text-[#14383A]">
          We would love to hear from you.
        </p>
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
        <nav aria-label="Legal" className="flex flex-wrap gap-x-5 gap-y-1">
          <Link href="/terms" className="inline-flex min-h-10 items-center font-semibold text-[#167C80] hover:underline">
            Terms
          </Link>
          <Link href="/privacy" className="inline-flex min-h-10 items-center font-semibold text-[#167C80] hover:underline">
            Privacy notice
          </Link>
          <Link href="/cookies" className="inline-flex min-h-10 items-center font-semibold text-[#167C80] hover:underline">
            Cookie notice
          </Link>
        </nav>
        <p>
          Anything else? Say hello at{" "}
          <a
            href={`mailto:${GENERAL_EMAIL}`}
            className="font-semibold text-[#167C80] hover:underline"
          >
            {GENERAL_EMAIL}
          </a>
          .
        </p>
      </div>
    </footer>
  );
}
