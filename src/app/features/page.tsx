import { AppShell } from "@/components/layout/AppShell";

const coManage = [
  "The contact person starts as you, the person who posted the event. A switch on the right hides that contact on the event page.",
  "You can add another events contact person.",
  "Each events contact has an “Invite to co-manage this event” button.",
  "The invite sends that person an email.",
  "The email offers accept or ignore. If they accept, they can co-manage the event.",
] as const;

const coManageCantonese = [
  "聯絡人預設係你，即係發佈活動嗰個人。右邊有個開關，可以喺活動頁面收埋呢個聯絡資料。",
  "你可以再加多一位活動聯絡人。",
  "每位活動聯絡人都有個「邀請共同管理此活動」掣。",
  "撳咗就會發一封電郵畀嗰個人。",
  "電郵可以揀接受或者唔理。接受咗就可以一齊管理呢個活動。",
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

        <section
          className="space-y-3 rounded-2xl border border-[#D7E4E5] bg-white/90 p-5 shadow-[0_8px_24px_rgba(22,124,128,0.06)]"
          lang="zh-HK"
        >
          <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#14383A]">
            活動聯絡人同共同管理
          </h2>
          <p className="text-sm text-[#4A5C5D]">
            你發佈活動嘅時候，可以揀邊個俾人聯絡，同邊個可以一齊睇住個活動。
          </p>
          <ol className="list-decimal space-y-2 pl-5 text-sm text-[#14383A]">
            {coManageCantonese.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ol>
        </section>
      </div>
    </AppShell>
  );
}
