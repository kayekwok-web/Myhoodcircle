"use client";

import { useState, useTransition } from "react";
import { importContactsAction } from "@/app/actions";
import {
  describeSkipped,
  FileError,
  readContactFile,
  skippedTotal,
  type ParsedFile,
  type UploadCategory,
} from "@/lib/contact-file";
import { CATEGORY_LABELS, type TargetCategory } from "@/lib/constants";
import type { ImportResult } from "@/lib/contact-import";

export type CampaignOption = { key: string; name: string; category: TargetCategory };

type Props = {
  campaign: CampaignOption;
  disabled: boolean;
  onImported: (ids: number[]) => void;
};

type Filter = "all" | UploadCategory;
type Notice = { kind: "ok" | "error" | "info"; text: string; details?: string[] } | null;

export function ContactUpload(p: Props) {
  const [file, setFile] = useState<{ name: string; parsed: ParsedFile } | null>(null);
  const [unticked, setUnticked] = useState<Set<number>>(() => new Set());
  const [filter, setFilter] = useState<Filter>("all");
  const [notice, setNotice] = useState<Notice>(null);
  const [pending, start] = useTransition();

  const parsed = file?.parsed ?? null;
  const visible = parsed ? (filter === "all" ? parsed.rows : parsed.rows.filter((r) => r.category === filter)) : [];
  const ticked = visible.filter((r) => !unticked.has(r.line));
  const countOf = (c: UploadCategory) => (parsed ? parsed.rows.filter((r) => r.category === c).length : 0);

  const onFile = async (input: HTMLInputElement) => {
    const picked = input.files?.[0];
    input.value = "";
    if (!picked) return;
    setNotice(null);
    try {
      const result = await readContactFile(picked);
      setFile({ name: picked.name, parsed: result });
      setUnticked(new Set());
      setFilter("all");
    } catch (error) {
      setFile(null);
      setNotice({ kind: "error", text: error instanceof FileError ? error.message : "That file could not be read." });
    }
  };

  const toggle = (line: number) =>
    setUnticked((prev) => {
      const next = new Set(prev);
      if (next.has(line)) next.delete(line);
      else next.add(line);
      return next;
    });

  const discard = () => {
    setFile(null);
    setUnticked(new Set());
    setNotice(null);
  };

  const onAdd = () =>
    start(async () => {
      setNotice(null);
      const r = await importContactsAction(
        ticked.map(({ name, contact, source_url, event_description, notes }) => ({
          name,
          contact,
          category: p.campaign.category,
          source_url,
          event_description,
          notes,
        })),
      );
      if (!r.ok) return setNotice({ kind: "error", text: r.error });
      const done = r as unknown as { ok: true } & ImportResult;
      p.onImported(done.ids);
      setFile(null);
      setUnticked(new Set());
      const parts = [
        `${done.created} new contact${done.created === 1 ? "" : "s"} saved`,
        done.existing ? `${done.existing} already stored (not changed)` : "",
        done.rejected.length ? `${done.rejected.length} rejected` : "",
      ].filter(Boolean);
      setNotice({
        kind: done.ids.length > 0 ? "ok" : "error",
        text: `${parts.join(", ")}. ${done.ids.length} selected in the list below${
          p.campaign.category === "organisation" ? ". Confirm each organisational address in the list before it can be emailed" : ""
        }.`,
        details: done.rejected.map((x) => `${x.name || x.contact}: ${x.reason}`),
      });
    });

  const skipped = parsed ? describeSkipped(parsed.skipped, parsed.unknownValues) : [];

  return (
    <div className="upload stack-sm" aria-label="Add recipients from a file">
      <div>
        <h3>Add recipients from a file</h3>
        <p className="muted small">
          Choose a CSV or Excel (.xlsx) file with <code>name</code>, <code>email</code> and <code>category</code> columns (optional:{" "}
          <code>website</code>, <code>event</code>, <code>notes</code>). The file stays on your computer and is read in this browser tab. Only the rows you
          tick are saved, as ordinary contacts, with the same checks and duplicate rule as adding a contact by hand.
        </p>
      </div>
      <div>
        <label htmlFor="contact-file">Contact list file</label>
        <input
          id="contact-file"
          type="file"
          accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          disabled={p.disabled || pending}
          onChange={(e) => void onFile(e.target)}
        />
      </div>
      {notice ? (
        <div role={notice.kind === "error" ? "alert" : "status"} className={`notice notice-${notice.kind}`}>
          {notice.text}
          {notice.details && notice.details.length > 0 ? (
            <ul className="small">
              {notice.details.slice(0, 10).map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {file && parsed ? (
        <div className="stack-sm">
          <div className="notice notice-info small">
            <strong>{file.name}</strong>: {parsed.totalRows} row{parsed.totalRows === 1 ? "" : "s"} read, {parsed.rows.length} usable.
            {skippedTotal(parsed.skipped) > 0 ? (
              <>
                {" "}
                <strong>{skippedTotal(parsed.skipped)} skipped:</strong>
                <ul>
                  {skipped.map((s) => (
                    <li key={s}>{s}</li>
                  ))}
                </ul>
              </>
            ) : null}
          </div>
          <div>
            <label htmlFor="upload-filter">Rows to show</label>
            <select id="upload-filter" value={filter} onChange={(e) => setFilter(e.target.value as Filter)}>
              <option value="all">All usable rows ({parsed.rows.length})</option>
              {(["government", "organisation"] as const).map((c) => (
                <option key={c} value={c}>
                  {CATEGORY_LABELS[c]} ({countOf(c)})
                </option>
              ))}
            </select>
          </div>
          {visible.length === 0 ? (
            <p className="muted small">
              {filter === "all" ? "The file has no usable rows." : `The file has no ${CATEGORY_LABELS[filter].toLowerCase()} rows.`}
            </p>
          ) : (
            <>
              <div className="row-between">
                <strong>
                  {ticked.length} of {visible.length} ticked
                </strong>
                <div className="row">
                  <button className="btn btn-sm" type="button" onClick={() => setUnticked(new Set())} disabled={pending}>
                    Tick all
                  </button>
                  <button className="btn btn-sm" type="button" onClick={() => setUnticked(new Set(visible.map((r) => r.line)))} disabled={pending}>
                    Untick all
                  </button>
                </div>
              </div>
              <div className="recipient-list" role="group" aria-label="Rows in the file">
                {visible.map((r) => (
                  <div key={r.line} className="recipient">
                    <input
                      id={`u-${r.line}`}
                      type="checkbox"
                      checked={!unticked.has(r.line)}
                      onChange={() => toggle(r.line)}
                      disabled={pending}
                      aria-label={`Tick ${r.name}`}
                    />
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <label htmlFor={`u-${r.line}`} style={{ marginBottom: 0 }}>
                        {r.name}
                      </label>
                      <div className="small email-cell">{r.contact}</div>
                      {r.source_url || r.event_description ? (
                        <div className="small muted">{[r.source_url, r.event_description].filter(Boolean).join(" · ")}</div>
                      ) : null}
                    </div>
                    <span className="muted small">row {r.line}</span>
                  </div>
                ))}
              </div>
            </>
          )}
          <div className="row">
            <button className="btn btn-primary" type="button" onClick={onAdd} disabled={ticked.length === 0 || pending || p.disabled}>
              {pending ? "Adding…" : `Add ${ticked.length} to recipients`}
            </button>
            <button className="btn" type="button" onClick={discard} disabled={pending}>
              Clear file
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
