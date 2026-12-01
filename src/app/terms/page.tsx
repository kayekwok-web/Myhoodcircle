import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument } from "@/components/legal/LegalDocument";
import { GENERAL_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "The rules for using My Hood Circle.",
};

export default function TermsPage() {
  return (
    <LegalDocument title="Terms & Conditions" updated="1 December 2026">
      <p>
        These Terms apply when you visit, use or post content on My Hood Circle.
        By creating an account, signing in or using the posting features, you
        agree to these Terms and our <Link href="/privacy">Privacy Policy</Link>.
        If you do not agree, please do not use the service.
      </p>

      <section className="space-y-2">
        <h2>1. About My Hood Circle</h2>
        <p>
          My Hood Circle is a local community platform that helps people discover
          nearby activities, offers and community stories.
        </p>
        <p>
          It allows users and organisers to publish information about activities,
          locations, events and offers.
        </p>
        <p>
          My Hood Circle is an information and discovery platform. We do not
          organise, manage, supervise or book activities on behalf of organisers.
        </p>
      </section>

      <section className="space-y-2">
        <h2>2. Who operates the service</h2>
        <p>My Hood Circle is operated by:</p>
        <p>Man Kit Kwok trading as My Hood Circle</p>
        <p>
          Business address:
          <br />
          61 Bridge Street, Kington, HR5 3DJ, United Kingdom
        </p>
        <p>
          Email: <a href={`mailto:${GENERAL_EMAIL}`}>{GENERAL_EMAIL}</a>
          <br />
          Website:{" "}
          <a href="https://www.myhoodcircle.com">https://www.myhoodcircle.com</a>
        </p>
      </section>

      <section className="space-y-2">
        <h2>3. Your account</h2>
        <p>An account is required to publish content.</p>
        <p>You must:</p>
        <ul>
          <li>Provide accurate information when creating an account.</li>
          <li>Keep your sign-in details secure.</li>
          <li>Not impersonate another person or organisation.</li>
          <li>Not use another person’s account without permission.</li>
        </ul>
        <p>You can delete your account through the Account page.</p>
      </section>

      <section className="space-y-2">
        <h2>4. Publishing activities and content</h2>
        <p>You are responsible for the information you publish.</p>
        <p>When posting, you agree to:</p>
        <ul>
          <li>Provide accurate activity details, dates, times, prices and locations.</li>
          <li>Have permission to publish any information, photographs or other material you submit.</li>
          <li>Obtain any necessary permissions, licences or approvals for your activity.</li>
          <li>Respect the privacy and rights of other people.</li>
          <li>Update or remove information that is no longer accurate.</li>
          <li>Ensure that your activity is lawful and safe.</li>
        </ul>
        <p>You must not publish:</p>
        <ul>
          <li>Illegal, fraudulent or misleading content.</li>
          <li>Hate speech, harassment or threatening material.</li>
          <li>Private personal information without permission.</li>
          <li>Content that encourages dangerous or unlawful behaviour.</li>
          <li>Content that infringes another person’s intellectual property rights.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2>5. Organisers and activities</h2>
        <p>Organisers are solely responsible for their activities, including:</p>
        <ul>
          <li>Planning and running the activity.</li>
          <li>The safety of participants.</li>
          <li>Venue permissions and necessary insurance.</li>
          <li>Accurate descriptions, age suitability and accessibility information.</li>
          <li>Cancellations, changes and communication with participants.</li>
        </ul>
        <p>
          My Hood Circle does not independently verify every organiser or activity
          and does not guarantee that an activity will take place as advertised.
        </p>
        <p>Users should make their own enquiries before attending.</p>
      </section>

      <section className="space-y-2">
        <h2>6. Coupons and offers</h2>
        <p>Coupons and offers are provided by the organisers or businesses that publish them.</p>
        <p>The publisher is responsible for:</p>
        <ul>
          <li>The accuracy of the offer.</li>
          <li>Its availability and expiry date.</li>
          <li>Redemption conditions and restrictions.</li>
          <li>Honouring the advertised offer.</li>
        </ul>
        <p>My Hood Circle does not guarantee that an offer will be available or accepted.</p>
        <p>
          Unless expressly stated otherwise, My Hood Circle does not sell or fulfil
          the offers published on the platform.
        </p>
      </section>

      <section className="space-y-2">
        <h2>7. Content ownership</h2>
        <p>You retain ownership of the content you publish.</p>
        <p>
          By submitting content, you give My Hood Circle a non-exclusive,
          royalty-free licence to store, display and distribute that content as
          reasonably necessary to operate and promote the platform.
        </p>
        <p>You confirm that you have the rights and permissions needed to grant this licence.</p>
        <p>
          This licence ends when the content is deleted, except where temporary
          retention is necessary for backups, legal obligations or legitimate
          dispute resolution.
        </p>
      </section>

      <section className="space-y-2">
        <h2>8. Reporting and content moderation</h2>
        <p>
          You can report inappropriate or potentially harmful content using the
          reporting function where available.
        </p>
        <p>We may review reports and take appropriate action, including:</p>
        <ul>
          <li>Removing or hiding content.</li>
          <li>Requesting corrections.</li>
          <li>Restricting posting privileges.</li>
          <li>Suspending or closing accounts.</li>
        </ul>
        <p>
          We may take action where reasonably necessary to protect users, comply
          with the law or maintain the integrity of the platform.
        </p>
      </section>

      <section className="space-y-2">
        <h2>9. Acceptable use</h2>
        <p>You must not:</p>
        <ul>
          <li>Attempt to access accounts or systems without permission.</li>
          <li>Interfere with the security or operation of the website.</li>
          <li>Scrape or collect information in a way that harms the service or breaches applicable law.</li>
          <li>Send spam or misuse invitations and reporting functions.</li>
          <li>Use the platform for fraudulent or unlawful purposes.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2>10. Third-party services and links</h2>
        <p>
          The platform may contain links to third-party websites, maps, businesses
          and services.
        </p>
        <p>
          These services are operated independently. My Hood Circle is not
          responsible for their content, availability, privacy practices or
          transactions.
        </p>
        <p>You should review their own terms before using them.</p>
      </section>

      <section className="space-y-2">
        <h2>11. Availability of the service</h2>
        <p>
          We aim to keep My Hood Circle available and working reliably, but we
          cannot guarantee uninterrupted access or that every feature will always
          be available.
        </p>
        <p>We may update, suspend or discontinue features where reasonably necessary.</p>
      </section>

      <section className="space-y-2">
        <h2>12. Liability</h2>
        <p>
          Nothing in these Terms excludes or limits liability where doing so would
          be unlawful, including liability for death or personal injury caused by
          negligence, fraud or fraudulent misrepresentation.
        </p>
        <p>Nothing in these Terms affects your statutory consumer rights.</p>
        <p>To the extent permitted by law, My Hood Circle is not responsible for:</p>
        <ul>
          <li>The actions or omissions of organisers or other users.</li>
          <li>The accuracy of third-party listings.</li>
          <li>The safety, quality or delivery of activities organised by others.</li>
          <li>Loss caused by third-party services or circumstances outside our reasonable control.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2>13. Changes to these Terms</h2>
        <p>We may update these Terms when necessary.</p>
        <p>
          The latest version will be published on this page with an updated date.
          Continued use of the platform after changes take effect means you accept
          the updated Terms, where permitted by law.
        </p>
      </section>

      <section className="space-y-2">
        <h2>14. Complaints and contact</h2>
        <p>For questions, complaints or concerns about the platform, contact:</p>
        <p>
          <a href={`mailto:${GENERAL_EMAIL}`}>{GENERAL_EMAIL}</a>
        </p>
      </section>

      <section className="space-y-2">
        <h2>15. Governing law</h2>
        <p>These Terms are governed by the laws of England and Wales.</p>
        <p>
          Nothing in this section removes any mandatory consumer protection rights
          you may have under the laws of the UK country where you live.
        </p>
      </section>
    </LegalDocument>
  );
}
