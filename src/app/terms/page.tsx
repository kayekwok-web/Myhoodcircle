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

      <section className="space-y-1">
        <h2>1. About My Hood Circle</h2>
        <p>
          My Hood Circle is a local community platform that helps people discover
          nearby activities, offers and community stories. It allows users and
          organisers to publish information about activities, locations, events and
          offers. My Hood Circle is an information and discovery platform. We do not
          organise, manage, supervise or book activities on behalf of organisers.
        </p>
      </section>

      <section className="space-y-1">
        <h2>2. Who operates the service</h2>
        <p>
          My Hood Circle is operated by Man Kit Kwok trading as My Hood Circle.
          Business address: 61 Bridge Street, Kington, HR5 3DJ, United Kingdom.
          Email: <a href={`mailto:${GENERAL_EMAIL}`}>{GENERAL_EMAIL}</a>. Website:{" "}
          <a href="https://www.myhoodcircle.com">https://www.myhoodcircle.com</a>
        </p>
      </section>

      <section className="space-y-1">
        <h2>3. Your account</h2>
        <p>
          An account is required to publish content. You must provide accurate
          information when creating an account, keep your sign-in details secure,
          not impersonate another person or organisation, and not use another
          person’s account without permission. You can delete your account through
          the Account page.
        </p>
      </section>

      <section className="space-y-1">
        <h2>4. Publishing activities and content</h2>
        <p>
          You are responsible for the information you publish. When posting, you
          agree to provide accurate activity details, dates, times, prices and
          locations; to have permission to publish any information, photographs or
          other material you submit; to obtain any necessary permissions, licences or
          approvals for your activity; to respect the privacy and rights of other
          people; to update or remove information that is no longer accurate; and to
          ensure that your activity is lawful and safe.
        </p>
        <p>
          You must not publish illegal, fraudulent or misleading content, hate speech,
          harassment or threatening material, private personal information without
          permission, content that encourages dangerous or unlawful behaviour, or
          content that infringes another person’s intellectual property rights.
        </p>
      </section>

      <section className="space-y-1">
        <h2>5. Organisers and activities</h2>
        <p>
          Organisers are solely responsible for their activities, including planning
          and running the activity, the safety of participants, venue permissions and
          necessary insurance, accurate descriptions, age suitability and accessibility
          information, and cancellations, changes and communication with participants.
          My Hood Circle does not independently verify every organiser or activity and
          does not guarantee that an activity will take place as advertised. Users
          should make their own enquiries before attending.
        </p>
      </section>

      <section className="space-y-1">
        <h2>6. Coupons and offers</h2>
        <p>
          Coupons and offers are provided by the organisers or businesses that publish
          them. The publisher is responsible for the accuracy of the offer, its
          availability and expiry date, redemption conditions and restrictions, and
          honouring the advertised offer. My Hood Circle does not guarantee that an
          offer will be available or accepted. Unless expressly stated otherwise, My
          Hood Circle does not sell or fulfil the offers published on the platform.
        </p>
      </section>

      <section className="space-y-1">
        <h2>7. Content ownership</h2>
        <p>
          You retain ownership of the content you publish. By submitting content, you
          give My Hood Circle a non-exclusive, royalty-free licence to store, display
          and distribute that content as reasonably necessary to operate and promote
          the platform. You confirm that you have the rights and permissions needed to
          grant this licence. This licence ends when the content is deleted, except
          where temporary retention is necessary for backups, legal obligations or
          legitimate dispute resolution.
        </p>
      </section>

      <section className="space-y-1">
        <h2>8. Reporting and content moderation</h2>
        <p>
          You can report inappropriate or potentially harmful content using the
          reporting function where available. We may review reports and take
          appropriate action, including removing or hiding content, requesting
          corrections, restricting posting privileges, or suspending or closing
          accounts. We may take action where reasonably necessary to protect users,
          comply with the law or maintain the integrity of the platform.
        </p>
      </section>

      <section className="space-y-1">
        <h2>9. Acceptable use</h2>
        <p>
          You must not attempt to access accounts or systems without permission,
          interfere with the security or operation of the website, scrape or collect
          information in a way that harms the service or breaches applicable law, send
          spam or misuse invitations and reporting functions, or use the platform for
          fraudulent or unlawful purposes.
        </p>
      </section>

      <section className="space-y-1">
        <h2>10. Third-party services and links</h2>
        <p>
          The platform may contain links to third-party websites, maps, businesses and
          services. These services are operated independently. My Hood Circle is not
          responsible for their content, availability, privacy practices or
          transactions. You should review their own terms before using them.
        </p>
      </section>

      <section className="space-y-1">
        <h2>11. Availability of the service</h2>
        <p>
          We aim to keep My Hood Circle available and working reliably, but we cannot
          guarantee uninterrupted access or that every feature will always be
          available. We may update, suspend or discontinue features where reasonably
          necessary.
        </p>
      </section>

      <section className="space-y-1">
        <h2>12. Liability</h2>
        <p>
          Nothing in these Terms excludes or limits liability where doing so would be
          unlawful, including liability for death or personal injury caused by
          negligence, fraud or fraudulent misrepresentation. Nothing in these Terms
          affects your statutory consumer rights. To the extent permitted by law, My
          Hood Circle is not responsible for the actions or omissions of organisers or
          other users, the accuracy of third-party listings, the safety, quality or
          delivery of activities organised by others, or loss caused by third-party
          services or circumstances outside our reasonable control.
        </p>
      </section>

      <section className="space-y-1">
        <h2>13. Changes to these Terms</h2>
        <p>
          We may update these Terms when necessary. The latest version will be
          published on this page with an updated date. Continued use of the platform
          after changes take effect means you accept the updated Terms, where permitted
          by law.
        </p>
      </section>

      <section className="space-y-1">
        <h2>14. Complaints and contact</h2>
        <p>
          For questions, complaints or concerns about the platform, contact:{" "}
          <a href={`mailto:${GENERAL_EMAIL}`}>{GENERAL_EMAIL}</a>
        </p>
      </section>

      <section className="space-y-1">
        <h2>15. Governing law</h2>
        <p>
          These Terms are governed by the laws of England and Wales. Nothing in this
          section removes any mandatory consumer protection rights you may have under
          the laws of the UK country where you live.
        </p>
      </section>
    </LegalDocument>
  );
}
