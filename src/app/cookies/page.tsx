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
        My Hood Circle uses cookies and certain browser storage technologies to
        make the website work and remember selected preferences.
      </p>
      <p>
        This policy explains what these technologies do and how you can manage
        them.
      </p>

      <section className="space-y-2">
        <h2>1. What are cookies?</h2>
        <p>
          Cookies are small text files stored on your device when you visit a
          website.
        </p>
        <p>
          Websites may also use other technologies, such as Local Storage, to
          remember information in your browser.
        </p>
        <p>
          UK privacy rules can apply to both cookies and other technologies that
          store or access information on your device.
        </p>
      </section>

      <section className="space-y-2">
        <h2>2. Essential cookies</h2>
        <p>
          My Hood Circle uses essential cookies to support account access and
          website security.
        </p>
        <p>These currently include:</p>
        <h3>mhc_session</h3>
        <ul>
          <li>Keeps you signed in.</li>
          <li>Is used by the My Hood Circle website.</li>
          <li>Can remain active for up to 30 days.</li>
        </ul>
        <h3>mhc_google_state</h3>
        <ul>
          <li>Supports the Google sign-in process.</li>
          <li>Is temporary.</li>
          <li>Normally expires after approximately 10 minutes or when the sign-in process finishes.</li>
        </ul>
        <p>These cookies are used for essential website functions.</p>
      </section>

      <section className="space-y-2">
        <h2>3. Local Storage and other browser storage</h2>
        <p>
          My Hood Circle may use Local Storage to remember certain information on
          your device.
        </p>
        <p>This can include:</p>
        <h3>Saved items</h3>
        <p>Remembers activities or coupons you have chosen to save on your device.</p>
        <h3>Organiser profile selection</h3>
        <p>Remembers the organiser profile you last selected when publishing content.</p>
        <h3>Website notice preferences</h3>
        <p>Remembers whether you have dismissed certain website notices.</p>
        <p>These technologies help the website remember your choices between visits.</p>
      </section>

      <section className="space-y-2">
        <h2>4. Analytics and advertising</h2>
        <p>We do not intentionally use advertising or analytics cookies.</p>
        <p>
          If this changes, we will update this policy and obtain any consent
          required by law before using non-essential storage or tracking
          technologies.
        </p>
      </section>

      <section className="space-y-2">
        <h2>5. Third-party services</h2>
        <p>Some features connect to third-party services.</p>
        <h3>OpenStreetMap</h3>
        <p>
          When you search for an address, your search request may be sent to
          OpenStreetMap to provide location suggestions.
        </p>
        <h3>Google Maps</h3>
        <p>
          If you choose to open directions, your browser connects to Google Maps,
          which operates under its own privacy and cookie policies.
        </p>
        <p>Third-party websites may use their own cookies and storage technologies.</p>
      </section>

      <section className="space-y-2">
        <h2>6. Managing cookies</h2>
        <p>You can manage or delete cookies through your browser settings.</p>
        <p>
          Please be aware that blocking essential cookies may prevent you from
          signing in or using certain website features.
        </p>
      </section>

      <section className="space-y-2">
        <h2>7. Changes to this policy</h2>
        <p>We may update this policy when website features or legal requirements change.</p>
        <p>The latest version will be published on this page.</p>
      </section>

      <section className="space-y-2">
        <h2>8. Contact</h2>
        <p>If you have questions about cookies or website privacy, contact:</p>
        <p>
          <a href={`mailto:${GENERAL_EMAIL}`}>{GENERAL_EMAIL}</a>
          <br />
          Man Kit Kwok trading as My Hood Circle
          <br />
          61 Bridge Street, Kington, HR5 3DJ, United Kingdom
        </p>
      </section>
    </LegalDocument>
  );
}
