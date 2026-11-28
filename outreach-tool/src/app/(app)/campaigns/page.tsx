import Link from "next/link";
import { SendQueue } from "@/components/SendQueue";
import { CampaignEditor, type CampaignContact } from "@/components/CampaignEditor";
import { CampaignSettings } from "@/components/CampaignSettings";
import { currentViewer } from "@/lib/auth";
import { evaluateEligibility, isValidEmail, normaliseEmail } from "@/lib/campaign-rules";
import { listCampaigns } from "@/lib/campaigns";
import { sendPacing } from "@/lib/constants";
import { listContacts } from "@/lib/contacts";
import { getMailConfig } from "@/lib/mail-provider";
import { capStatus, queueStatus } from "@/lib/sending";
import { suppressedSet } from "@/lib/suppression";
import { getTemplate } from "@/lib/templates";

export const dynamic = "force-dynamic";
export const metadata = { title: "Campaigns" };

type Params = Promise<Record<string, string | string[] | undefined>>;

export default async function CampaignsPage({ searchParams }: { searchParams: Params }) {
  const sp = await searchParams;
  const raw = Array.isArray(sp.c) ? sp.c[0] : sp.c;
  const campaigns = await listCampaigns();
  const creating = sp.new !== undefined;
  const current = campaigns.find((c) => c.key === raw) ?? campaigns[0];
  const viewer = await currentViewer();
  const config = getMailConfig();
  const pacing = sendPacing(config.mode);
  const [caps, queue] = await Promise.all([capStatus(config.mode), queueStatus({ config })]);

  let editor = null;
  if (!creating) {
    const template = await getTemplate(current.key);
    const { rows } = await listContacts({ category: current.category, page: 1, limit: 500 });
    const suppressed = await suppressedSet(rows.map((c) => c.contact).filter(isValidEmail));
    const contacts: CampaignContact[] = rows.map((c) => {
      const verdict = evaluateEligibility(c, current.category, suppressed.has(normaliseEmail(c.contact)));
      return {
        id: c.id,
        name: c.name,
        contact: c.contact,
        status: c.status,
        incorporation: c.incorporation_status,
        incorporationNote: c.incorporation_signals,
        corporateConfirmed: c.corporate_confirmed,
        needsConfirmation: c.category === "organisation" && isValidEmail(c.contact),
        eligible: verdict.ok,
        reason: verdict.ok ? "" : verdict.reason,
      };
    });
    editor = (
      <>
        <CampaignSettings
          key={`${current.key}:${current.name}:${current.category}`}
          mode="edit"
          campaignKey={current.key}
          name={current.name}
          description={current.description}
          category={current.category}
        />
        <CampaignEditor
          key={`${current.key}:${current.category}`}
          campaign={current.key}
          name={current.name}
          category={current.category}
          campaigns={campaigns.map((c) => ({ key: c.key, name: c.name, category: c.category }))}
          initialSubject={template.subject}
          initialBody={template.body}
          saved={template.saved}
          contacts={contacts}
          mode={config.mode}
          from={config.from}
          caps={caps}
          ownerEmail={viewer.ok ? viewer.viewer.email : ""}
          batchSize={pacing.batchSize}
          batchDelayMs={pacing.delayMs}
        />
      </>
    );
  }

  return (
    <div className="stack">
      <div className="page-head">
        <h1>Campaigns</h1>
        <p>Edit the wording, preview it, send yourself a test, then send to a chosen group. You can rename a campaign, change who it is for, or add more campaigns.</p>
      </div>

      {config.mode === "dry-run" ? (
        <div className="notice notice-warn" role="status">
          <p>
            <strong>Dry-run mode.</strong> No real email is sent. Sends are recorded in the Send log with the exact message that would have gone out.
          </p>
          <p className="small">
            To go live, add <code>OUTREACH_EMAIL_API_KEY</code>, <code>OUTREACH_FROM_ADDRESS</code> and <code>OUTREACH_PUBLIC_BASE_URL</code> as
            secrets in the dashboard, then republish.
          </p>
          {config.liveBlockedReason ? <p className="small">{config.liveBlockedReason}</p> : null}
        </div>
      ) : (
        <div className="notice notice-error" role="status">
          <strong>Live mode.</strong> Emails are really sent from {config.from}.
        </div>
      )}

      <SendQueue initial={queue} gapMs={pacing.delayMs} batchSize={pacing.batchSize} />

      <div className="tabs" role="tablist" aria-label="Campaign">
        {campaigns.map((c) => {
          const active = !creating && c.key === current.key;
          return (
            <Link key={c.key} href={`/campaigns?c=${c.key}`} className={active ? "tab active" : "tab"} role="tab" aria-selected={active}>
              {c.name}
            </Link>
          );
        })}
        <Link href="/campaigns?new=1" className={creating ? "tab active" : "tab"} role="tab" aria-selected={creating}>
          + New campaign
        </Link>
      </div>

      {creating ? <CampaignSettings mode="create" /> : editor}
    </div>
  );
}
