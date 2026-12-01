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
        <h2>Why we use it</h2>
        <ul>
          <li>To create your account and show the activities and coupons you post. This is necessary to provide the service you ask for.</li>
          <li>To keep the site reliable and to look into reports of harmful or misleading posts. This is our legitimate interest in running a safe neighbourhood site.</li>
          <li>To send service emails you trigger, such as a sign-in or verification message, a co-organiser invite, or the yearly organiser check. These are part of running the account, not a marketing list.</li>
          <li>We do not sell personal information, and we do not use advertising or analytics cookies.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2>Who else sees it</h2>
        <ul>
          <li>Anything you publish, such as an activity, coupon or organiser name, is visible to people using the site. Contact details stay hidden when you choose that option.</li>
          <li>Google, only if you choose Google sign-in, receives the sign-in request. Opening directions can also take you to Google Maps. That is your choice to leave this site.</li>
          <li>When you search for a place, the search text is sent to OpenStreetMap’s Nominatim service so we can suggest addresses.</li>
          <li>Our email provider sends the service emails described above.</li>
          <li>We may share information if the law requires it.</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2>How long we keep it</h2>
        <p>
          We keep your account and the posts on it until you delete the account
          or remove the post. A sign-in cookie lasts up to 30 days. The short
          cookie used to start Google sign-in lasts about 10 minutes. You can
          also read the <Link href="/cookies">cookie notice</Link>.
        </p>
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
