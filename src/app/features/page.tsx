import { AppShell } from "@/components/layout/AppShell";

const howItWorks = [
  "Register with a personal email address. Anyone is welcome to post events as well.",
  "Then add your organisation. If you use a .gov.uk email address, the part before the @ is always hidden, and there is no option to show it. The card stays uncluttered, and the domain after the @ shows the post comes from a real government person. Other organisations and individuals can hide or show their email address. It is shown by default, but you can hide it. For example, a freelancer on Gmail would find a bare @gmail.com useless.",
  "As a government body, you will hear about new features first, giving you more time to prepare.",
] as const;

const coManage = [
  "The contact person starts as you, the person who posted the event. A switch on the right hides that contact on the event page.",
  "You can add another events contact person.",
  "Each events contact has an “Invite to co-manage this event” button.",
  "The invite sends that person an email.",
  "The email offers accept or ignore. If they accept, they can co-manage the event.",
] as const;

export default function FeaturesPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="space-y-2">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Features
          </h1>
          <p className="text-sm text-[#5A6A6B]">
            How events work on My Hood Circle.
          </p>
        </header>

        <section className="space-y-3 rounded-2xl border border-[#D7E4E5] bg-white/90 p-5 shadow-[0_8px_24px_rgba(22,124,128,0.06)]">
          <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#14383A]">
            How it works
          </h2>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-[#14383A]">
            {howItWorks.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </section>

        <section className="space-y-3 rounded-2xl border border-[#D7E4E5] bg-white/90 p-5 shadow-[0_8px_24px_rgba(22,124,128,0.06)]">
          <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#14383A]">
            Event contacts and co-management
          </h2>
          <p className="text-sm text-[#4A5C5D]">
            When you post an event, you choose who people can reach, and who can look after it with you.
          </p>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-[#14383A]">
            {coManage.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </section>
      </div>
    </AppShell>
  );
}
