import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument } from "@/components/legal/LegalDocument";
import { GENERAL_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Cookie notice",
  description: "The cookies and on-device storage My Hood Circle uses.",
};

export default function CookiesPage() {
  return (
    <LegalDocument title="Cookie notice" updated="1 December 2026">
      <p>
        My Hood Circle uses only essential cookies. They keep you signed in and
        make Google sign-in safe. We do not use
        advertising cookies or analytics cookies, so we do not ask you to opt in
        before the site loads. Questions:{" "}
        <a href={`mailto:${GENERAL_EMAIL}`}>{GENERAL_EMAIL}</a>.
      </p>

      <section className="space-y-2">
        <h2>Cookies we set</h2>
        <ul>
          <li>
            <strong>mhc_session.</strong> Remembers that you are signed in. It
            lasts up to 30 days, is sent only to this site, and is not readable
            by page scripts.
          </li>
          <li>
            <strong>mhc_google_state.</strong> A short check used only while you
            start Google sign-in. It lasts about 10 minutes and is deleted when
            sign-in finishes.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2>Stored on this device</h2>
        <p>These stay in your browser and are not cookies:</p>
        <ul>
          <li>Hearts you tap, so saved activities and coupons stay on this device.</li>
          <li>The organiser profile you last posted as, so the form can remember it.</li>
          <li>Whether you have dismissed the short cookie notice at the bottom of the page.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2>Other sites</h2>
        <p>
          Searching for an address sends the search text to OpenStreetMap. That
          is a request for a result, not a cookie we store. If you open
          directions, your browser goes to Google Maps under Google’s own terms.
          Read how we use personal information in the{" "}
          <Link href="/privacy">privacy notice</Link>.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Your browser</h2>
        <p>
          You can block or delete cookies in your browser settings. If you block
          the sign-in cookie, you will need to sign in again each visit, and
          Google sign-in may not complete.
        </p>
      </section>
    </LegalDocument>
  );
}
