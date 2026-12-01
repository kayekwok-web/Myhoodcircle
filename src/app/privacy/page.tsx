import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument } from "@/components/legal/LegalDocument";
import { GENERAL_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How My Hood Circle uses personal information.",
};

const subheading = "font-semibold text-[#14383A]";

export default function PrivacyPage() {
  return (
    <LegalDocument title="Privacy Policy" updated="1 December 2026">
      <p>
        My Hood Circle helps people discover local activities, offers and
        community information. It also allows organisers and users to publish
        content.
      </p>
      <p>
        This Privacy Policy explains what personal information we collect, why we
        use it, who we share it with and the choices available to you.
      </p>

      <section className="space-y-2">
        <h2>1. Who is responsible for your information?</h2>
        <p>The data controller is:</p>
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
        <h2>2. Information we collect</h2>
        <p>Depending on how you use the platform, we may collect:</p>
        <h3 className={subheading}>Account information</h3>
        <ul>
          <li>Email address.</li>
          <li>Password hash, if you create a password.</li>
          <li>Display name.</li>
          <li>Postal code, if provided.</li>
          <li>Google account name and email address, if you choose Google sign-in.</li>
        </ul>
        <h3 className={subheading}>Profile and organiser information</h3>
        <ul>
          <li>Profile photograph or logo.</li>
          <li>Short biography.</li>
          <li>Language preferences.</li>
          <li>Organisation name and type.</li>
          <li>Organiser contact details, including email, telephone number, website and address where provided.</li>
        </ul>
        <h3 className={subheading}>Published content</h3>
        <ul>
          <li>Activities and event descriptions.</li>
          <li>Dates, times, prices and locations.</li>
          <li>Map pins and meeting points.</li>
          <li>Coupons and offers.</li>
          <li>Community stories.</li>
          <li>Photographs and other uploaded material.</li>
          <li>Messages, reports and co-organiser invitations.</li>
        </ul>
        <h3 className={subheading}>Platform activity</h3>
        <ul>
          <li>Saved or hidden items.</li>
          <li>Organiser profile selections.</li>
          <li>Information required to maintain your login session.</li>
          <li>Technical information necessary to protect the platform and investigate misuse.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2>3. How and why we use your information</h2>
        <p>
          We only use personal information where we have an appropriate legal basis
          under UK data protection law.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr>
                <th className="border border-[#D7E4E5] bg-[#F0F7F7] px-3 py-2 font-semibold">Purpose</th>
                <th className="border border-[#D7E4E5] bg-[#F0F7F7] px-3 py-2 font-semibold">Legal basis</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Creating and managing accounts", "Contract"],
                ["Signing in and account authentication", "Contract"],
                ["Creating and displaying profiles and published content", "Contract"],
                ["Sending account verification and requested service emails", "Contract"],
                ["Processing reports and investigating misuse", "Legitimate interests"],
                ["Maintaining website security and preventing abuse", "Legitimate interests"],
                ["Keeping records required by law", "Legal obligation"],
                ["Sending permitted business-to-business promotional emails", "Legitimate interests, where applicable"],
              ].map(([purpose, basis]) => (
                <tr key={purpose}>
                  <td className="border border-[#D7E4E5] px-3 py-2 align-top">{purpose}</td>
                  <td className="border border-[#D7E4E5] px-3 py-2 align-top">{basis}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p>
          Where we rely on legitimate interests, we consider our interests alongside
          your rights and expectations.
        </p>
        <p>You can object to processing based on legitimate interests.</p>
      </section>

      <section className="space-y-2">
        <h2>4. Public information</h2>
        <p>Some information you publish may be visible to other website visitors, including:</p>
        <ul>
          <li>Activity and event details.</li>
          <li>Public organiser names and profiles.</li>
          <li>Business and organisation information.</li>
          <li>Coupons and community stories.</li>
        </ul>
        <p>
          Please avoid publishing personal or confidential information that you do
          not want to be publicly available.
        </p>
        <p>
          Where available, you can choose whether certain organiser contact details
          are displayed publicly.
        </p>
      </section>

      <section className="space-y-2">
        <h2>5. Emails and communications</h2>
        <p>We send service-related emails when necessary, including:</p>
        <ul>
          <li>Sign-in and verification messages.</li>
          <li>Co-organiser invitations.</li>
          <li>Account-related notifications.</li>
          <li>Organiser profile verification or renewal messages.</li>
        </ul>
        <p>We may also contact relevant organisations about listing local activities on My Hood Circle.</p>
        <p>
          Business-to-business promotional emails are sent only where permitted by
          applicable electronic marketing and data protection laws.
        </p>
        <p>We identify ourselves in these communications and provide a way to opt out.</p>
        <p>
          We do not send unsolicited marketing emails to individual subscribers,
          including sole traders and certain partnerships, unless the required consent
          or another lawful exception applies.
        </p>
        <p>You can unsubscribe from promotional communications at any time.</p>
      </section>

      <section className="space-y-2">
        <h2>6. Cookies and device storage</h2>
        <p>
          We use essential cookies and certain browser storage technologies to
          operate website features.
        </p>
        <p>These may include:</p>
        <ul>
          <li>Keeping you signed in.</li>
          <li>Supporting Google sign-in.</li>
          <li>Remembering saved items.</li>
          <li>Remembering your last selected organiser profile.</li>
        </ul>
        <p>We do not use personal information stored on your device for advertising purposes.</p>
        <p>
          Please see our <Link href="/cookies">Cookies Policy</Link> for further
          information.
        </p>
      </section>

      <section className="space-y-2">
        <h2>7. Third-party services</h2>
        <p>We use third-party services to operate and maintain My Hood Circle.</p>
        <p>These may include:</p>
        <h3 className={subheading}>Website hosting and database providers</h3>
        <p>
          Our hosting and database infrastructure providers store and process account
          information, profiles and published content on our behalf.
        </p>
        <h3 className={subheading}>Resend</h3>
        <p>
          Used to deliver service and permitted promotional emails and provide email
          delivery information, such as bounces and complaints.
        </p>
        <h3 className={subheading}>Google</h3>
        <p>
          If you choose Google sign-in, Google authenticates your account and shares
          the information needed for sign-in.
        </p>
        <h3 className={subheading}>OpenStreetMap</h3>
        <p>
          Used to display maps and provide address suggestions when you search for
          locations. Your browser or our server may send the relevant search request
          and technical information, including IP address.
        </p>
        <h3 className={subheading}>Google Maps</h3>
        <p>
          If you choose to open directions, your browser may connect to Google Maps.
          Google processes information under its own privacy terms.
        </p>
        <p>
          Third-party services may process information under their own privacy
          policies and contractual arrangements.
        </p>
        <p>We do not sell your personal information.</p>
      </section>

      <section className="space-y-2">
        <h2>8. International data transfers</h2>
        <p>Some service providers may process personal information outside the United Kingdom.</p>
        <p>
          Where a transfer is restricted under UK data protection law, we will ensure
          an appropriate legal transfer mechanism is in place, such as UK adequacy
          regulations or approved contractual safeguards.
        </p>
      </section>

      <section className="space-y-2">
        <h2>9. How long we keep information</h2>
        <p>
          We keep personal information only for as long as reasonably necessary for
          the purposes described in this policy.
        </p>
        <p>In general:</p>
        <h3 className={subheading}>Account information</h3>
        <p>
          Retained while your account remains active. When you delete your account,
          we remove the associated information from the live platform, subject to
          information we are legally required or permitted to retain.
        </p>
        <h3 className={subheading}>Published activities and coupons</h3>
        <p>
          Retained until you delete the content or your account, subject to necessary
          legal and safety records.
        </p>
        <h3 className={subheading}>Verification information</h3>
        <p>
          Temporary verification codes expire after their stated validity period.
          Stored verification codes are protected using hashing where applicable.
        </p>
        <h3 className={subheading}>Reports and messages</h3>
        <p>
          Retained while needed to investigate reports, maintain platform safety or
          resolve disputes.
        </p>
        <h3 className={subheading}>Email delivery and unsubscribe records</h3>
        <p>
          May be retained as necessary to respect unsubscribe requests, investigate
          delivery issues and prevent further unwanted communications.
        </p>
        <h3 className={subheading}>Backups</h3>
        <p>
          Information in routine system backups may remain until those backups are
          overwritten in accordance with the applicable backup retention cycle.
        </p>
        <h3 className={subheading}>Legal and safety records</h3>
        <p>
          Relevant information may be retained for as long as necessary to comply
          with legal obligations, investigate disputes or establish, exercise or
          defend legal claims.
        </p>
      </section>

      <section className="space-y-2">
        <h2>10. Your data protection rights</h2>
        <p>Depending on the circumstances, you may have the right to:</p>
        <ul>
          <li>Request access to your personal information.</li>
          <li>Ask us to correct inaccurate information.</li>
          <li>Request deletion of your information.</li>
          <li>Request restriction of processing.</li>
          <li>Object to processing based on legitimate interests.</li>
          <li>Request data portability where the legal conditions apply.</li>
          <li>Withdraw consent where processing is based on consent.</li>
        </ul>
        <p>To exercise your rights, email:</p>
        <p>
          <a href={`mailto:${GENERAL_EMAIL}`}>{GENERAL_EMAIL}</a>
        </p>
        <p>We may need to verify your identity before responding.</p>
        <p>We normally respond within one month, subject to any lawful extension.</p>
      </section>

      <section className="space-y-2">
        <h2>11. Complaints</h2>
        <p>
          If you are unhappy with how we handle your personal information, please
          contact us first so we can try to resolve your concerns.
        </p>
        <p>You also have the right to complain to the Information Commissioner’s Office (ICO).</p>
        <p>
          Website:{" "}
          <a href="https://ico.org.uk/make-a-complaint/">https://ico.org.uk/make-a-complaint/</a>
        </p>
      </section>

      <section className="space-y-2">
        <h2>12. Children’s information</h2>
        <p>My Hood Circle is intended for people who create accounts and publish neighbourhood activities.</p>
        <p>We do not knowingly create accounts for children under 13.</p>
        <p>
          Activities listed on the platform may be intended for children, but the
          responsibility for organising and supervising those activities remains with
          the organiser and relevant adults.
        </p>
        <p>
          If you believe a child under 13 has provided personal information through an
          account, please contact us so we can investigate and take appropriate action.
        </p>
      </section>

      <section className="space-y-2">
        <h2>13. Changes to this policy</h2>
        <p>
          We may update this Privacy Policy when our services, technology or legal
          requirements change.
        </p>
        <p>The latest version will always be available on this page, together with its updated date.</p>
      </section>

      <section className="space-y-2">
        <h2>14. Contact</h2>
        <p>For privacy questions or requests concerning your personal information:</p>
        <p>
          Man Kit Kwok trading as My Hood Circle
          <br />
          61 Bridge Street, Kington, HR5 3DJ, United Kingdom
          <br />
          <a href={`mailto:${GENERAL_EMAIL}`}>{GENERAL_EMAIL}</a>
        </p>
      </section>
    </LegalDocument>
  );
}
