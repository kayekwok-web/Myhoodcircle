import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument } from "@/components/legal/LegalDocument";
import { GENERAL_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Terms",
  description: "The rules for using My Hood Circle.",
};

export default function TermsPage() {
  return (
    <LegalDocument title="Terms" updated="1 December 2026">
      <p>
        These terms apply when you browse or post on My Hood Circle. By creating
        an account, signing in, or posting, you agree to them and to the{" "}
        <Link href="/privacy">privacy notice</Link>. If you do not agree, do not
        use the site. Questions:{" "}
        <a href={`mailto:${GENERAL_EMAIL}`}>{GENERAL_EMAIL}</a>.
      </p>

      <section className="space-y-2">
        <h2>The service</h2>
        <p>
          My Hood Circle lets people look up local activities, coupons and
          stories, and lets account holders post them. Listings come from the
          people who post them. We do not check every detail, and a listing can
          change or be removed.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Your account</h2>
        <p>
          You need an account to post. Keep your sign-in to yourself. You are
          responsible for what happens under your account. You can delete the
          account from the Account page.
        </p>
      </section>

      <section className="space-y-2">
        <h2>What you post</h2>
        <ul>
          <li>Post only what you have the right to share.</li>
          <li>Activities, places, prices and dates should be accurate as far as you know.</li>
          <li>Do not post anything illegal, hateful, misleading, or that puts someone at risk.</li>
          <li>Do not post other people’s private contact details unless they have agreed.</li>
        </ul>
        <p>
          We may edit, hide or remove a post, or close an account, if it breaks
          these terms or we need to protect people using the site.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Coupons</h2>
        <p>
          A coupon is an offer from the organiser who posted it, not a promise
          from My Hood Circle. The organiser sets the title, terms, any extra
          terms, and the expiry date. Check with the organiser before you rely
          on an offer. We do not take payment for coupons on this site.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Acceptable use</h2>
        <p>
          Do not misuse the site. That includes trying to break into an account,
          scraping in a way that overloads the service, or sending spam through
          invites or reports.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Liability</h2>
        <p>
          We provide the site with reasonable care. We do not promise that it
          will always be available or that every listing is complete. Nothing
          here limits liability for death or personal injury caused by
          negligence, or for fraud, or any right you have by law that cannot be
          excluded. Subject to that, we are not liable for loss that arises from
          relying on a listing or from a problem outside our reasonable control.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Law</h2>
        <p>
          These terms are governed by the laws of England and Wales. The courts
          of England and Wales hear disputes, except that you can still bring a
          claim in the courts of the UK country where you live if the law gives
          you that choice.
        </p>
      </section>
      <p className="pt-10 text-right text-[9px] font-normal leading-3 text-[#C9D3D4]">
        My Hood Circle is operated by Man Kit Kwok
      </p>
    </LegalDocument>
  );
}
