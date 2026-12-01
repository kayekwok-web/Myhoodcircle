import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument } from "@/components/legal/LegalDocument";
import { GENERAL_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How My Hood Circle uses personal information.",
};

export default function PrivacyPage() {
  return (
    <LegalDocument title="Privacy Policy" updated="1 December 2026">
      <p>
        My Hood Circle helps people discover local activities, offers and community
        information. It also allows organisers and users to publish content. This
        Privacy Policy explains what personal information we collect, why we use it,
        who we share it with and the choices available to you.
      </p>

      <section className="space-y-1">
        <h2>1. Who is responsible for your information?</h2>
        <p>
          The data controller is Man Kit Kwok trading as My Hood Circle. Business
          address: 61 Bridge Street, Kington, HR5 3DJ, United Kingdom. Email:{" "}
          <a href={`mailto:${GENERAL_EMAIL}`}>{GENERAL_EMAIL}</a>. Website:{" "}
          <a href="https://www.myhoodcircle.com">https://www.myhoodcircle.com</a>
        </p>
      </section>

      <section className="space-y-1">
        <h2>2. Information we collect</h2>
        <p>Depending on how you use the platform, we may collect the following.</p>
        <p>
          <strong>Account information:</strong> email address; password hash, if you
          create a password; display name; postal code, if provided; and Google account
          name and email address, if you choose Google sign-in.
        </p>
        <p>
          <strong>Profile and organiser information:</strong> profile photograph or
          logo; short biography; language preferences; organisation name and type; and
          organiser contact details, including email, telephone number, website and
          address where provided.
        </p>
        <p>
          <strong>Published content:</strong> activities and event descriptions; dates,
          times, prices and locations; map pins and meeting points; coupons and offers;
          community stories; photographs and other uploaded material; and messages,
          reports and co-organiser invitations.
        </p>
        <p>
          <strong>Platform activity:</strong> saved or hidden items; organiser profile
          selections; information required to maintain your login session; and
          technical information necessary to protect the platform and investigate
          misuse.
        </p>
      </section>

      <section className="space-y-1">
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
          your rights and expectations. You can object to processing based on
          legitimate interests.
        </p>
      </section>

      <section className="space-y-1">
        <h2>4. Public information</h2>
        <p>
          Some information you publish may be visible to other website visitors,
          including activity and event details, public organiser names and profiles,
          business and organisation information, and coupons and community stories.
          Please avoid publishing personal or confidential information that you do not
          want to be publicly available. Where available, you can choose whether certain
          organiser contact details are displayed publicly.
        </p>
      </section>

      <section className="space-y-1">
        <h2>5. Emails and communications</h2>
        <p>
          We send service-related emails when necessary, including sign-in and
          verification messages, co-organiser invitations, account-related notifications
          and organiser profile verification or renewal messages. We may also contact
          relevant organisations about listing local activities on My Hood Circle.
        </p>
        <p>
          Business-to-business promotional emails are sent only where permitted by
          applicable electronic marketing and data protection laws. We identify
          ourselves in these communications and provide a way to opt out. We do not send
          unsolicited marketing emails to individual subscribers, including sole traders
          and certain partnerships, unless the required consent or another lawful
          exception applies. You can unsubscribe from promotional communications at any
          time.
        </p>
      </section>

      <section className="space-y-1">
        <h2>6. Cookies and device storage</h2>
        <p>
          We use essential cookies and certain browser storage technologies to operate
          website features. These may include keeping you signed in, supporting Google
          sign-in, remembering saved items and remembering your last selected organiser
          profile. We do not use personal information stored on your device for
          advertising purposes. Please see our <Link href="/cookies">Cookies Policy</Link>{" "}
          for further information.
        </p>
      </section>

      <section className="space-y-1">
        <h2>7. Third-party services</h2>
        <p>
          We use third-party services to operate and maintain My Hood Circle. These may
          include the following.
        </p>
        <p>
          <strong>Website hosting and database providers:</strong> our hosting and
          database infrastructure providers store and process account information,
          profiles and published content on our behalf.
        </p>
        <p>
          <strong>Resend:</strong> used to deliver service and permitted promotional
          emails and provide email delivery information, such as bounces and complaints.
        </p>
        <p>
          <strong>Google:</strong> if you choose Google sign-in, Google authenticates
          your account and shares the information needed for sign-in.
        </p>
        <p>
          <strong>OpenStreetMap:</strong> used to display maps and provide address
          suggestions when you search for locations. Your browser or our server may send
          the relevant search request and technical information, including IP address.
        </p>
        <p>
          <strong>Google Maps:</strong> if you choose to open directions, your browser may
          connect to Google Maps. Google processes information under its own privacy
          terms.
        </p>
        <p>
          Third-party services may process information under their own privacy policies
          and contractual arrangements. We do not sell your personal information.
        </p>
      </section>

      <section className="space-y-1">
        <h2>8. International data transfers</h2>
        <p>
          Some service providers may process personal information outside the United
          Kingdom. Where a transfer is restricted under UK data protection law, we will
          ensure an appropriate legal transfer mechanism is in place, such as UK
          adequacy regulations or approved contractual safeguards.
        </p>
      </section>

      <section className="space-y-1">
        <h2>9. How long we keep information</h2>
        <p>
          We keep personal information only for as long as reasonably necessary for the
          purposes described in this policy. In general, account information is retained
          while your account remains active. When you delete your account, we remove the
          associated information from the live platform, subject to information we are
          legally required or permitted to retain. Published activities and coupons are
          retained until you delete the content or your account, subject to necessary
          legal and safety records. Temporary verification codes expire after their
          stated validity period, and stored verification codes are protected using
          hashing where applicable. Reports and messages are retained while needed to
          investigate reports, maintain platform safety or resolve disputes. Email
          delivery and unsubscribe records may be retained as necessary to respect
          unsubscribe requests, investigate delivery issues and prevent further unwanted
          communications. Information in routine system backups may remain until those
          backups are overwritten in accordance with the applicable backup retention
          cycle. Relevant legal and safety records may be retained for as long as
          necessary to comply with legal obligations, investigate disputes or establish,
          exercise or defend legal claims.
        </p>
      </section>

      <section className="space-y-1">
        <h2>10. Your data protection rights</h2>
        <p>
          Depending on the circumstances, you may have the right to request access to
          your personal information, ask us to correct inaccurate information, request
          deletion of your information, request restriction of processing, object to
          processing based on legitimate interests, request data portability where the
          legal conditions apply, and withdraw consent where processing is based on
          consent.
        </p>
        <p>
          To exercise your rights, email <a href={`mailto:${GENERAL_EMAIL}`}>{GENERAL_EMAIL}</a>.
          We may need to verify your identity before responding. We normally respond
          within one month, subject to any lawful extension.
        </p>
      </section>

      <section className="space-y-1">
        <h2>11. Complaints</h2>
        <p>
          If you are unhappy with how we handle your personal information, please
          contact us first so we can try to resolve your concerns. You also have the
          right to complain to the Information Commissioner’s Office (ICO). Website:{" "}
          <a href="https://ico.org.uk/make-a-complaint/">https://ico.org.uk/make-a-complaint/</a>
        </p>
      </section>

      <section className="space-y-1">
        <h2>12. Children’s information</h2>
        <p>
          My Hood Circle is intended for people who create accounts and publish
          neighbourhood activities. We do not knowingly create accounts for children
          under 13. Activities listed on the platform may be intended for children, but
          the responsibility for organising and supervising those activities remains
          with the organiser and relevant adults. If you believe a child under 13 has
          provided personal information through an account, please contact us so we can
          investigate and take appropriate action.
        </p>
      </section>

      <section className="space-y-1">
        <h2>13. Changes to this policy</h2>
        <p>
          We may update this Privacy Policy when our services, technology or legal
          requirements change. The latest version will always be available on this page,
          together with its updated date.
        </p>
      </section>

      <section className="space-y-1">
        <h2>14. Contact</h2>
        <p>
          For privacy questions or requests concerning your personal information, contact
          Man Kit Kwok trading as My Hood Circle, 61 Bridge Street, Kington, HR5 3DJ,
          United Kingdom, <a href={`mailto:${GENERAL_EMAIL}`}>{GENERAL_EMAIL}</a>.
        </p>
      </section>
    </LegalDocument>
  );
}
