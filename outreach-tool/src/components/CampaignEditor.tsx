"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";
import {
  previewAction,
  recipientEmailAction,
  previewRecipientsAction,
  resetTemplateAction,
  saveTemplateAction,
  setCorporateAction,
  startRunAction,
  testSendAction,
  type PreviewData,
} from "@/app/actions";
import {
  FOOTER_IDENTITY_LINE,
  SENDER_NAME,
  SIGNATURE_CONTACT_EMAIL,
  TEST_INBOX,
  type CampaignKey,
  type TargetCategory,
} from "@/lib/constants";
import { ContactUpload, type CampaignOption } from "@/components/ContactUpload";
import { QUEUE_KICK_EVENT } from "@/components/SendQueue";
import type { RecipientPreview, CapStatus } from "@/lib/sending";
import { CORPORATE_EXPLANATION, IncorporationBadge } from "@/components/ContactRow";
import { INCORPORATION_EXPLANATION, type Incorporation } from "@/lib/constants";

export type CampaignContact = {
  id: number;
  name: string;
  contact: string;
  status: string;
  incorporation: Incorporation;
  incorporationNote: string;
  corporateConfirmed: boolean;
  needsConfirmation: boolean;
  eligible: boolean;
  reason: string;
};

type Props = {
  campaign: CampaignKey;
  name: string;
  category: TargetCategory;
  campaigns: CampaignOption[];
  initialSubject: string;
  initialBody: string;
  saved: boolean;
  contacts: CampaignContact[];
  mode: "dry-run" | "live";
  from: string;
  caps: CapStatus;
  ownerEmail: string;
  batchSize: number;
  batchDelayMs: number;
};

type Notice = { kind: "ok" | "error" | "info"; text: string } | null;

export function CampaignEditor(p: Props) {
  const router = useRouter();
  const [subject, setSubject] = useState(p.initialSubject);
  const [body, setBody] = useState(p.initialBody);
  const [notice, setNotice] = useState<Notice>(null);
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [confirm, setConfirm] = useState<RecipientPreview | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [running, setRunning] = useState(false);
  const [pending, start] = useTransition();

  const dry = p.mode === "dry-run";
  const eligible = useMemo(() => p.contacts.filter((c) => c.eligible), [p.contacts]);
  const overRunCap = selected.size > p.caps.perRun;

  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const guarded = <T extends { ok: boolean }>(fn: () => Promise<T>, after?: (r: T) => void) =>
    start(async () => {
      setNotice(null);
      const r = await fn();
      after?.(r);
    });

  const onSave = () =>
    guarded(
      () => saveTemplateAction(p.campaign, subject, body),
      (r) => setNotice(r.ok ? { kind: "ok", text: "Template saved." } : { kind: "error", text: (r as { error: string }).error }),
    );

  const onReset = () =>
    guarded(
      () => resetTemplateAction(p.campaign),
      (r) => {
        if (r.ok) {
          router.refresh();
          setNotice({ kind: "info", text: "Reset to the default template. Reload this tab to see it." });
        }
      },
    );

  const onPreview = () =>
    guarded(
      () => previewAction(p.campaign, subject, body),
      (r) => {
        if (r.ok) {
          const { subject: s, html, text, headers } = r as unknown as PreviewData & { ok: true };
          setPreview({ subject: s, html, text, headers });
        } else {
          setPreview(null);
          setNotice({ kind: "error", text: (r as { error: string }).error });
        }
      },
    );

  const onTest = (destination: "self" | "inbox") =>
    guarded(
      () => testSendAction(p.campaign, subject, body, destination),
      (r) => {
        if (!r.ok) return setNotice({ kind: "error", text: (r as { error: string }).error });
        const d = r as unknown as { mode: string; result: string; detail: string; to: string };
        setNotice({
          kind: d.result === "sent" ? "ok" : d.result === "dry-run" ? "info" : "error",
          text:
            d.result === "dry-run"
              ? `Dry-run: no email was sent. A test to ${d.to} was recorded in the Send log with the exact message.`
              : d.result === "sent"
                ? `Test email sent to ${d.to}.`
                : `Test not sent: ${d.detail}`,
        });
      },
    );

  const onReview = () =>
    guarded(
      () => previewRecipientsAction(p.campaign, [...selected], subject, body),
      (r) => {
        if (!r.ok) return setNotice({ kind: "error", text: (r as { error: string }).error });
        const { eligible: e, excluded: x } = r as unknown as RecipientPreview & { ok: true };
        setConfirm({ eligible: e, excluded: x });
        setConfirmed(false);
      },
    );

  const onSend = async () => {
    if (!confirm) return;
    setRunning(true);
    setNotice(null);
    const started = await startRunAction(p.campaign, confirm.eligible.map((e) => e.id), subject, body);
    setRunning(false);
    if (!started.ok) return setNotice({ kind: "error", text: started.error });
    const { total } = started as unknown as { total: number };
    setConfirm(null);
    setConfirmed(false);
    setSelected(new Set());
    router.refresh();
    window.dispatchEvent(new Event(QUEUE_KICK_EVENT));
    setNotice({
      kind: "ok",
      text: `${total} email${total === 1 ? "" : "s"} added to the send queue for ${p.name}. ${
        dry ? "Dry-run: nothing will be sent." : ""
      } Watch progress in the Send queue at the top of the page. You can switch tabs and queue another campaign; everything shares one queue.`.replace(/\s+/g, " "),
    });
  };

  const isGovernment = p.category === "government";

  return (
    <div className="stack">
      <section className="card stack-sm">
        <div>
          <h2>Wording</h2>
          <p className="muted small">
            Use <code>{"{{name}}"}</code> (or <code>{"{{org_name}}"}</code>) to insert the organisation name and{" "}
            <code>{"{{sender_name}}"}</code> for the sender&apos;s name
            {isGovernment ? (
              <>
                , and <code>{"{{gov_domain}}"}</code> for the domain of the government address each email goes to (the preview shows
                example.gov.uk). Recipients without a government address are left out at review.
              </>
            ) : null}
            .{" "}
            {isGovernment
              ? "Government departments post events free, permanently. The coupon offer is not allowed here and will be refused."
              : "Private organisations and charities get one free year if they register by 31 December 2026, then normal pricing. The coupon offer (two months free) belongs in this campaign only."}
          </p>
        </div>
        <div>
          <label htmlFor="subject">Subject</label>
          <input id="subject" type="text" value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={150} />
        </div>
        <div>
          <label htmlFor="body">Body</label>
          <textarea id="body" value={body} onChange={(e) => setBody(e.target.value)} style={{ minHeight: 260 }} maxLength={8000} />
          <p className="hint">
            You do not need to add a sign-off or footer. A default signature (reply line, &ldquo;Best regards, {SENDER_NAME}&rdquo;,
            logo, myhoodcircle.com and {SIGNATURE_CONTACT_EMAIL}) is always added automatically; a &ldquo;Best
            regards&rdquo; sign-off typed at the end of the body is replaced by it. It is followed by &ldquo;If you&apos;re not interested, just ignore this email — we won&apos;t contact you
            again.&rdquo; Below it, in small grey text: &ldquo;{FOOTER_IDENTITY_LINE}&rdquo;, myhoodcircle.com and {SIGNATURE_CONTACT_EMAIL}, then an unsubscribe link.
            There is no phone number and no postal address.
          </p>
        </div>
        <div className="row">
          <button className="btn btn-primary" type="button" onClick={onSave} disabled={pending || running}>
            Save template
          </button>
          <button className="btn" type="button" onClick={onPreview} disabled={pending || running}>
            Preview
          </button>
          <button className="btn btn-sm" type="button" onClick={onReset} disabled={pending || running}>
            Reset to default
          </button>
        </div>
        {notice ? (
          <div role={notice.kind === "error" ? "alert" : "status"} className={`notice notice-${notice.kind === "ok" ? "ok" : notice.kind === "error" ? "error" : "info"}`}>
            {notice.text}
          </div>
        ) : null}
        {!p.saved ? <p className="muted small">Showing the default template. Save it to keep your edits.</p> : null}
      </section>

      {preview ? (
        <section className="card stack-sm" aria-label="Preview">
          <h2>Preview</h2>
          <div className="small">
            <span className="label">Subject</span>
            {preview.subject}
          </div>
          <iframe className="preview-frame" title="Email preview" sandbox="" srcDoc={preview.html} />
          <details className="disclosure">
            <summary>Plain text version and headers</summary>
            <pre className="mono">{`${Object.entries(preview.headers)
              .map(([k, v]) => `${k}: ${v}`)
              .join("\n")}\n\n${preview.text}`}</pre>
          </details>
        </section>
      ) : null}

      <section className="card stack-sm">
        <div className="row-between">
          <div>
            <h2>Recipients</h2>
            <p className="muted small">
              {eligible.length} of {p.contacts.length} can be emailed now. Limits: {p.caps.perRun} per run, {p.caps.perDay} per day ({p.caps.sentToday}{" "}
              used today), {p.batchSize === 1
                ? `added to one send queue shared by every campaign, sent one at a time with a ${Math.round(p.batchDelayMs / 1000)} second gap (about ${Math.round(60000 / p.batchDelayMs)} a minute in total). Keep this page open until the queue finishes.`
                : `sent in batches of ${p.batchSize} with a ${Math.round(p.batchDelayMs / 1000)} second pause.`}
            </p>
          </div>
          <div className="row">
            <button className="btn btn-sm" type="button" onClick={() => setSelected(new Set(eligible.slice(0, p.caps.perRun).map((c) => c.id)))} disabled={eligible.length === 0 || running}>
              Select all eligible
            </button>
            <button className="btn btn-sm" type="button" onClick={() => setSelected(new Set())} disabled={selected.size === 0 || running}>
              Clear
            </button>
          </div>
        </div>
        <div className="notice notice-info small">
          <strong>Incorporation.</strong> Incorporated bodies (councils and other government bodies, limited companies, registered CIOs and charitable
          companies) can be cold-emailed without prior consent. Unincorporated contacts (sole traders, ordinary partnerships, unincorporated groups
          and charity trusts) need prior consent. Unknown counts as unincorporated. The detected status is a hint, not a legal finding. It is shown
          for information only and does not change who can be selected yet.
        </div>
        {!isGovernment ? (
          <div className="notice notice-info small">
            <strong>Why confirm each address?</strong> {CORPORATE_EXPLANATION}
          </div>
        ) : null}
        <ContactUpload
          campaign={{ key: p.campaign, name: p.name, category: p.category }}
          campaigns={p.campaigns}
          disabled={running}
          onImported={(ids) => {
            setSelected((prev) => new Set([...prev, ...ids]));
            setConfirm(null);
            router.refresh();
          }}
        />
        {p.contacts.length === 0 ? (
          <p className="muted">No contacts in this category yet.</p>
        ) : (
          <div className="recipient-list" role="group" aria-label="Recipients">
            {p.contacts.map((c) => (
              <div key={c.id} className={c.eligible ? "recipient" : "recipient disabled"}>
                <input
                  id={`r-${c.id}`}
                  type="checkbox"
                  checked={selected.has(c.id)}
                  disabled={!c.eligible || running}
                  onChange={() => toggle(c.id)}
                  aria-label={`Select ${c.name}`}
                />
                <div style={{ minWidth: 0, flex: 1 }}>
                  <label htmlFor={`r-${c.id}`} style={{ marginBottom: 0 }}>
                    {c.name}
                  </label>
                  <div className="small email-cell">{c.contact || "No email"}</div>
                  <div className="small" style={{ marginTop: 2 }}>
                    <IncorporationBadge status={c.incorporation} />{" "}
                    <span className="muted">
                      {c.incorporation === "unknown" ? "Treated as unincorporated. " : ""}
                      {c.incorporationNote || INCORPORATION_EXPLANATION[c.incorporation]}
                    </span>
                  </div>
                  {!c.eligible ? <div className="why">{c.reason}</div> : null}
                  {c.needsConfirmation && c.status === "new" ? (
                    <label className="check small" style={{ marginTop: 4 }}>
                      <input
                        type="checkbox"
                        checked={c.corporateConfirmed}
                        disabled={pending || running}
                        onChange={(e) =>
                          start(async () => {
                            await setCorporateAction(c.id, e.target.checked);
                            router.refresh();
                          })
                        }
                      />
                      <span>Confirm corporate/organisational address</span>
                    </label>
                  ) : null}
                </div>
                <span className={`badge badge-${c.status}`}>{c.status}</span>
              </div>
            ))}
          </div>
        )}
        {notice ? (
          <div role={notice.kind === "error" ? "alert" : "status"} className={`notice notice-${notice.kind === "ok" ? "ok" : notice.kind === "error" ? "error" : "info"}`}>
            {notice.text}
          </div>
        ) : null}
        <div className="row-between">
          <strong>{selected.size} selected</strong>
          <div className="row">
            <button className="btn" type="button" onClick={() => onTest("self")} disabled={pending || running}>
              Send test to myself{p.ownerEmail ? ` (${p.ownerEmail})` : ""}
            </button>
            <button className="btn" type="button" onClick={() => onTest("inbox")} disabled={pending || running}>
              Send test to {TEST_INBOX}
            </button>
            <button className="btn btn-primary" type="button" disabled={selected.size === 0 || overRunCap || pending || running} onClick={onReview}>
              Review and send…
            </button>
          </div>
        </div>
        {overRunCap ? <div className="notice notice-error">You can send to at most {p.caps.perRun} contacts in one run. Deselect some.</div> : null}
      </section>

      {confirm ? (
        <section className="card stack-sm" aria-label="Confirm send" style={{ borderColor: dry ? "#f5d9a0" : "#f4b7b1" }}>
          <h2>Confirm {dry ? "dry-run" : "send"}</h2>
          <p>
            <strong>
              {confirm.eligible.length} recipient{confirm.eligible.length === 1 ? "" : "s"}
            </strong>{" "}
            will receive {p.name}
            {dry ? "." : ` from ${p.from}.`}
          </p>
          {dry ? (
            <div className="notice notice-warn">
              Dry-run mode: nothing is sent. Each message is recorded in the Send log so you can see exactly what would go out.
            </div>
          ) : (
            <div className="notice notice-error">Live mode: these emails will really be sent and cannot be recalled.</div>
          )}
          {confirm.excluded.length > 0 ? (
            <details className="disclosure" open>
              <summary>{confirm.excluded.length} selected but excluded</summary>
              <ul className="small">
                {confirm.excluded.map((x) => (
                  <li key={x.id}>
                    {x.name}: {x.reason}
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
          {confirm.eligible.length > 0 ? (
            <RecipientEmail campaign={p.campaign} subject={subject} body={body} recipients={confirm.eligible} />
          ) : null}
          <label className="check">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} disabled={running} />
            <span>
              I have checked the wording and the recipients, and I understand each email will include the identity footer and an unsubscribe link.
            </span>
          </label>
          <div className="row">
            <button
              className={dry ? "btn btn-primary" : "btn btn-solid-danger"}
              type="button"
              disabled={!confirmed || running || confirm.eligible.length === 0}
              onClick={onSend}
            >
              {running ? "Adding…" : dry ? `Run dry-run for ${confirm.eligible.length}` : `Queue ${confirm.eligible.length} email${confirm.eligible.length === 1 ? "" : "s"} to send`}
            </button>
            <button className="btn" type="button" disabled={running} onClick={() => setConfirm(null)}>
              Cancel
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}

type Shown = { id: number; result: { ok: true; subject: string; html: string; to: string; name: string } | { ok: false; error: string } };

function RecipientEmail(p: { campaign: string; subject: string; body: string; recipients: { id: number; name: string; email: string }[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const [shown, setShown] = useState<Shown | null>(null);
  const current = p.recipients.find((r) => r.id === picked) ?? p.recipients[0];
  const currentId = current.id;
  const { campaign, subject, body } = p;

  useEffect(() => {
    let live = true;
    void recipientEmailAction(campaign, currentId, subject, body).then((r) => {
      if (!live) return;
      setShown({ id: currentId, result: r.ok ? (r as unknown as Shown["result"]) : { ok: false, error: (r as { error: string }).error } });
    });
    return () => {
      live = false;
    };
  }, [campaign, currentId, subject, body]);

  const ready = shown && shown.id === currentId ? shown.result : null;
  return (
    <div className="stack-sm" aria-label="Email for each recipient">
      <div>
        <label htmlFor="review-recipient">Review the email as it will reach</label>
        <select id="review-recipient" value={currentId} onChange={(e) => setPicked(Number(e.target.value))}>
          {p.recipients.map((r) => (
            <option key={r.id} value={r.id}>
              {r.name} ({r.email})
            </option>
          ))}
        </select>
        <p className="hint">
          Each recipient gets their own copy with their name filled in and a personal unsubscribe link. Pick a recipient to check their copy.
        </p>
      </div>
      {!ready ? (
        <p className="muted small">Loading…</p>
      ) : ready.ok ? (
        <>
          <div className="small">
            <div>
              <span className="label">To</span> {ready.name} &lt;{ready.to}&gt;
            </div>
            <div>
              <span className="label">Subject</span> {ready.subject}
            </div>
          </div>
          <iframe className="preview-frame" title={`Email for ${ready.name}`} sandbox="" srcDoc={ready.html} />
        </>
      ) : (
        <div className="notice notice-error">{ready.error}</div>
      )}
    </div>
  );
}
