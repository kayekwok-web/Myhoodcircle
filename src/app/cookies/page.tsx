import type { Metadata } from "next";
import { LegalDocument } from "@/components/legal/LegalDocument";
import { GENERAL_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Cookies",
  description: "The cookies and browser storage My Hood Circle uses.",
};

export default function CookiesPage() {
  return (
    <LegalDocument title="Cookies" updated="1 December 2026">
      <p>
        My Hood Circle uses cookies and certain browser storage technologies to make
        the website work and remember selected preferences. This policy explains what
        these technologies do and how you can manage them.
      </p>

      <section className="space-y-1">
        <h2>1. What are cookies?</h2>
        <p>
          Cookies are small text files stored on your device when you visit a website.
          Websites may also use other technologies, such as Local Storage, to remember
          information in your browser. UK privacy rules can apply to both cookies and
          other technologies that store or access information on your device.
        </p>
      </section>

      <section className="space-y-1">
        <h2>2. Essential cookies</h2>
        <p>
          My Hood Circle uses essential cookies to support account access and website
          security. These currently include the following. <strong>mhc_session</strong>{" "}
          keeps you signed in, is used by the My Hood Circle website and can remain
          active for up to 30 days. <strong>mhc_google_state</strong> supports the Google
          sign-in process, is temporary and normally expires after approximately 10
          minutes or when the sign-in process finishes. These cookies are used for
          essential website functions.
        </p>
      </section>

      <section className="space-y-1">
        <h2>3. Local Storage and other browser storage</h2>
        <p>
          My Hood Circle may use Local Storage to remember certain information on your
          device. This can include saved items, which remembers activities or coupons you
          have chosen to save on your device; organiser profile selection, which
          remembers the organiser profile you last selected when publishing content; and
          website notice preferences, which remembers whether you have dismissed certain
          website notices. These technologies help the website remember your choices
          between visits.
        </p>
      </section>

      <section className="space-y-1">
        <h2>4. Analytics and advertising</h2>
        <p>
          We do not intentionally use advertising or analytics cookies. If this changes,
          we will update this policy and obtain any consent required by law before using
          non-essential storage or tracking technologies.
        </p>
      </section>

      <section className="space-y-1">
        <h2>5. Third-party services</h2>
        <p>
          Some features connect to third-party services. When you search for an address,
          your search request may be sent to OpenStreetMap to provide location
          suggestions. If you choose to open directions, your browser connects to Google
          Maps, which operates under its own privacy and cookie policies. Third-party
          websites may use their own cookies and storage technologies.
        </p>
      </section>

      <section className="space-y-1">
        <h2>6. Managing cookies</h2>
        <p>
          You can manage or delete cookies through your browser settings. Please be aware
          that blocking essential cookies may prevent you from signing in or using certain
          website features.
        </p>
      </section>

      <section className="space-y-1">
        <h2>7. Changes to this policy</h2>
        <p>
          We may update this policy when website features or legal requirements change.
          The latest version will be published on this page.
        </p>
      </section>

      <section className="space-y-1">
        <h2>8. Contact</h2>
        <p>
          If you have questions about cookies or website privacy, contact{" "}
          <a href={`mailto:${GENERAL_EMAIL}`}>{GENERAL_EMAIL}</a>, or write to Man Kit
          Kwok trading as My Hood Circle, 61 Bridge Street, Kington, HR5 3DJ, United
          Kingdom.
        </p>
      </section>
    </LegalDocument>
  );
}
