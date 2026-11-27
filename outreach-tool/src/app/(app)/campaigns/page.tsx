import Link from "next/link";
import { SendQueue } from "@/components/SendQueue";
import { CampaignEditor, type CampaignContact } from "@/components/CampaignEditor";
import { currentViewer } from "@/lib/auth";
import { evaluateEligibility, isValidEmail, normaliseEmail } from "@/lib/campaign-rules";
import { CAMPAIGN_CATEGORY, CAMPAIGN_KEYS, CAMPAIGN_LABELS, sendPacing, type CampaignKey } from "@/lib/constants";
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
  const campaign: CampaignKey = CAMPAIGN_KEYS.includes(raw as CampaignKey) ? (raw as CampaignKey) : "A";
  const viewer = await currentViewer();
  const config = getMailConfig();
  const pacing = sendPacing(config.mode);
  const [template, caps, queue] = await Promise.all([getTemplate(campaign), capStatus(config.mode), queueStatus({ config })]);

  const { rows } = await listContacts({ category: CAMPAIGN_CATEGORY[campaign], page: 1, limit: 500 });
  const all = rows;
  const suppressed = await suppressedSet(all.map((c) => c.contact).filter(isValidEmail));
  const contacts: CampaignContact[] = all.map((c) => {
    const verdict = evaluateEligibility(c, campaign, suppressed.has(normaliseEmail(c.contact)));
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

  return (
    <div className="stack">
      <div className="page-head">
        <h1>Campaigns</h1>
        <p>Edit the wording, preview it, send yourself a test, then send to a chosen group.</p>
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
        {CAMPAIGN_KEYS.map((k) => (
          <Link key={k} href={`/campaigns?c=${k}`} className={k === campaign ? "tab active" : "tab"} role="tab" aria-selected={k === campaign}>
            {CAMPAIGN_LABELS[k]}
          </Link>
        ))}
      </div>

      <CampaignEditor
        key={campaign}
        campaign={campaign}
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
    </div>
  );
}
