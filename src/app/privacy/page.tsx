import type { Metadata } from "next";
import Link from "next/link";
import { LegalDocument } from "@/components/legal/LegalDocument";
import { GENERAL_EMAIL } from "@/lib/contact";

export const metadata: Metadata = {
  title: "Privacy notice",
  description: "How My Hood Circle uses personal information.",
};

export default function PrivacyPage() {
  return (
    <LegalDocument title="Privacy notice" updated="1 December 2026">
      <p>
        My Hood Circle helps neighbours find activities, coupons and local
        stories, and lets organisers post them. This notice explains what
        personal information we use and why. Contact us at{" "}
        <a href={`mailto:${GENERAL_EMAIL}`}>{GENERAL_EMAIL}</a>.
      </p>

      <section className="space-y-2">
        <h2>What we collect</h2>
        <ul>
          <li>Account details: email address, a password hash if you set a password, display name and postal code if you add them.</li>
          <li>If you sign in with Google: the email address and name Google shares with us. We do not receive your Google password.</li>
          <li>Profile details you add: a short bio, language, and organiser information such as organisation name, type, contact email, phone, website and address.</li>
          <li>What you post: activities, map pins, coupons, and messages you send through the site, including reports and co-organiser invites.</li>
          <li>Saves and hides you choose, including hearts stored on this device and items you hide from your own lists.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2>Who is responsible</h2>
        <p>
          My Hood Circle is operated by Man Kit Kwok, who is the controller of
          your personal information under UK data protection law. Postal
          address: 61 Bridge Street, Kington, HR5 3DJ. Email:{" "}
          <a href={`mailto:${GENERAL_EMAIL}`}>{GENERAL_EMAIL}</a>.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Why we use it, and our legal basis</h2>
        <ul>
          <li><strong>Account and profile details</strong> (email, password hash, name, postal code, bio, organiser details): to create your account, sign you in and run the service you asked for. Legal basis: contract.</li>
          <li><strong>Google sign-in details</strong>, only if you choose it: to sign you in with the email and name Google shares. Legal basis: contract.</li>
          <li><strong>Activities, pins, coupons and messages you post</strong>: to publish what you ask us to and deliver your messages, reports and co-organiser invites. Legal basis: contract.</li>
          <li><strong>Service emails</strong> you trigger, such as sign-in codes, verification links, co-organiser invites and the yearly organiser check: to run the account. Legal basis: contract, and legitimate interests in keeping organiser listings accurate.</li>
          <li><strong>Outreach emails</strong> to organisations we think may want to list activities, which carry a one-click unsubscribe: legal basis is legitimate interests in telling local organisers about the service. We stop as soon as you unsubscribe.</li>
          <li><strong>Reports, hides and abuse checks</strong>: to look into harmful or misleading posts and keep the site reliable and safe. Legal basis: legitimate interests.</li>
          <li><strong>Place search</strong>: the text you type is sent to OpenStreetMap to suggest addresses when our own database has no match. Legal basis: contract, because you asked for the search.</li>
          <li><strong>Strictly necessary cookies</strong> (sign-in and Google sign-in check): to keep you signed in and make Google sign-in safe. These need no consent. We do not use advertising or analytics cookies, so there is no consent request. If that changes we will ask first and rely on your consent.</li>
          <li><strong>Legal requests</strong>: we may use or share information where the law requires it. Legal basis: legal obligation.</li>
        </ul>
        <p>We do not sell personal information.</p>
      </section>

      <section className="space-y-2">
        <h2>Who else handles it</h2>
        <p>
          Anything you publish, such as an activity, coupon or organiser name, is
          visible to people using the site. Contact details stay hidden when you
          choose that option. These companies process information for us or
          receive it when you use a feature:
        </p>
        <ul>
          <li><strong>[Hosting provider, to be confirmed]</strong>: hosts the website and the database that stores accounts and posts. It acts as our processor.</li>
          <li><strong>Resend</strong> (Resend, Inc.): sends service and outreach emails and tells us about bounces and complaints. It receives the recipient email address and message content. It acts as our processor.</li>
          <li><strong>Google</strong>, only if you choose Google sign-in: authenticates you and shares your email address and name with us. Google acts as its own controller under its privacy policy.</li>
          <li><strong>OpenStreetMap</strong> (OpenStreetMap Foundation): provides map tiles and, through Nominatim, the place suggestions when you search for an address. Your browser and our server contact it, so it sees your IP address and the search text. It acts as its own controller.</li>
          <li><strong>Google Maps</strong>: only when you open directions. Your browser leaves this site and Google handles the request under its own terms.</li>
        </ul>
        <p>
          Some of these companies may process information outside the UK. Where
          they do, we rely on legal safeguards for international transfers, such as
          the UK’s approved transfer mechanisms or standard contractual clauses.
        </p>
      </section>

      <section className="space-y-2">
        <h2>How long we keep it</h2>
        <ul>
          <li><strong>Account and profile details</strong>: until you delete your account. Deleting it removes your account, profile, logo or avatar, posts, coupons, saves and reports from the live site straight away. Copies in routine database backups are overwritten on the host’s normal backup cycle.</li>
          <li><strong>Activities, pins, coupons and organiser profiles</strong>: until you delete them or your account.</li>
          <li><strong>Sign-in and verification codes</strong>: a code expires after 15 minutes and is stored only as a hash.</li>
          <li><strong>Sign-in cookie</strong>: up to 30 days. The short Google sign-in cookie lasts about 10 minutes and is deleted when sign-in finishes. See the <Link href="/cookies">cookie notice</Link>.</li>
          <li><strong>Reports and messages</strong>: reports you make are removed with your account. Reports about a post are removed when that post or its owner’s account is deleted.</li>
          <li><strong>Email delivery records and unsubscribe choices</strong>: kept while needed to stop further email to an address that unsubscribed, bounced or complained.</li>
          <li><strong>Place suggestions saved from OpenStreetMap</strong>: kept so the same place is not looked up twice. These are public place data, not personal data about you.</li>
          <li><strong>Legal and safety records</strong>: if we need them to deal with a complaint, dispute or legal claim, we keep the relevant information until the matter is resolved and the legal time limit has passed.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2>Your choices</h2>
        <p>
          You can update your profile on Account, hide contact details on an
          organiser profile, and delete your account there. You can ask us for
          a copy of your information, ask us to correct it, or object to how we
          use it, by emailing{" "}
          <a href={`mailto:${GENERAL_EMAIL}`}>{GENERAL_EMAIL}</a>. You can also
          complain to the Information Commissioner’s Office in the UK.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Children</h2>
        <p>
          My Hood Circle is for adults who post neighbourhood activities. We do
          not knowingly create accounts for children under 13. If you believe a
          child has given us personal information, email us and we will delete it.
        </p>
      </section>

      <section className="space-y-2">
        <h2>Changes</h2>
        <p>
          If this notice changes, we will update the date at the top. The{" "}
          <Link href="/terms">terms</Link> explain the rules for using the site.
        </p>
      </section>
      <p className="pt-10 text-right text-[9px] font-normal leading-3 text-[#C9D3D4]">
        My Hood Circle is operated by Man Kit Kwok
      </p>
    </LegalDocument>
  );
}
