"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import {
  previewAction,
  previewRecipientsAction,
  resetTemplateAction,
  saveTemplateAction,
  setCorporateAction,
  startRunAction,
  stepRunAction,
  testSendAction,
  type PreviewData,
} from "@/app/actions";
import type { CampaignKey } from "@/lib/constants";
import type { RecipientPreview, RunProgress, CapStatus } from "@/lib/sending";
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

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function CampaignEditor(p: Props) {
  const router = useRouter();
  const [subject, setSubject] = useState(p.initialSubject);
  const [body, setBody] = useState(p.initialBody);
  const [notice, setNotice] = useState<Notice>(null);
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [confirm, setConfirm] = useState<RecipientPreview | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [progress, setProgress] = useState<RunProgress | null>(null);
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

  const onTest = () =>
    guarded(
      () => testSendAction(p.campaign, subject, body),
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
      () => previewRecipientsAction(p.campaign, [...selected]),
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
    if (!started.ok) {
      setRunning(false);
      return setNotice({ kind: "error", text: started.error });
    }
    const runId = (started as unknown as { runId: number }).runId;
    let last: RunProgress | null = null;
    for (let i = 0; i < 400; i++) {
      const step = await stepRunAction(runId);
      if (!step.ok) {
        setNotice({ kind: "error", text: step.error });
        break;
      }
      last = (step as unknown as { progress: RunProgress }).progress;
      setProgress(last);
      if (last.status !== "running") break;
      await sleep(Math.max(last.waitMs, 500) + 200);
    }
    setRunning(false);
    setConfirm(null);
    setSelected(new Set());
    router.refresh();
    if (last) {
      setNotice({
        kind: last.failed > 0 ? "error" : "ok",
        text: `${dry ? "Dry-run finished" : "Run finished"}: ${dry ? last.dryRun : last.sent} ${dry ? "would be sent" : "sent"}, ${last.skipped} skipped, ${last.failed} failed. ${last.message}`.trim(),
      });
    }
  };

  const isGovernment = p.campaign === "A";

  return (
    <div className="stack">
      <section className="card stack-sm">
        <div>
          <h2>Wording</h2>
          <p className="muted small">
            Use <code>{"{{name}}"}</code> to insert the organisation name.{" "}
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
            You do not need to add a footer. &ldquo;My Hood Circle is operated by Kit Kwok&rdquo; and an unsubscribe link are added automatically to
            every email, in HTML and plain text.
          </p>
        </div>
        <div className="row">
          <button className="btn btn-primary" type="button" onClick={onSave} disabled={pending || running}>
            Save template
          </button>
          <button className="btn" type="button" onClick={onPreview} disabled={pending || running}>
            Preview
          </button>
          <button className="btn" type="button" onClick={onTest} disabled={pending || running}>
            Send test to myself{p.ownerEmail ? ` (${p.ownerEmail})` : ""}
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
                ? `sent one at a time with a ${Math.round(p.batchDelayMs / 1000)} second gap (about ${Math.round(60000 / p.batchDelayMs)} a minute). Keep this tab open until the run finishes.`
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
        <div className="row-between">
          <strong>{selected.size} selected</strong>
          <button className="btn btn-primary" type="button" disabled={selected.size === 0 || overRunCap || pending || running} onClick={onReview}>
            Review and send…
          </button>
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
            will receive Campaign {p.campaign}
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
          <label className="check">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} disabled={running} />
            <span>
              I have checked the wording and the recipients, and I understand each email will include the identity footer and an unsubscribe link.
            </span>
          </label>
          {progress ? (
            <div className="stack-sm" role="status">
              <div className="progress" aria-hidden="true">
                <span style={{ width: `${progress.total ? Math.round((progress.done / progress.total) * 100) : 0}%` }} />
              </div>
              <div className="small">
                {progress.done} of {progress.total} processed ({dry ? `${progress.dryRun} dry-run` : `${progress.sent} sent`}, {progress.skipped} skipped,{" "}
                {progress.failed} failed)
              </div>
            </div>
          ) : null}
          <div className="row">
            <button
              className={dry ? "btn btn-primary" : "btn btn-solid-danger"}
              type="button"
              disabled={!confirmed || running || confirm.eligible.length === 0}
              onClick={onSend}
            >
              {running ? "Working…" : dry ? `Run dry-run for ${confirm.eligible.length}` : `Send ${confirm.eligible.length} email${confirm.eligible.length === 1 ? "" : "s"}`}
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
