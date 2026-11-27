"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { searchAction } from "@/app/actions";
import type { SearchOutcome } from "@/lib/crawler";
import { CATEGORY_LABELS, type Category } from "@/lib/constants";

const DEFAULT_COLLECT =
  "Organiser contact email (the official website email, if found) plus the website URL as the source. If the organiser is only on social media, record the social media account name instead of an email. Note any upcoming events mentioned.";

const EXAMPLES = ["Norfolk government departments", "All UK government departments", "London", "Whole UK"];

export function SearchPanel({ configured }: { configured: boolean }) {
  const [scope, setScope] = useState("");
  const [collect, setCollect] = useState(DEFAULT_COLLECT);
  const [outcome, setOutcome] = useState<SearchOutcome | null>(null);
  const [pending, start] = useTransition();

  const run = (startIndex: number) =>
    start(async () => {
      setOutcome(await searchAction({ scope, collect, startIndex }));
    });

  return (
    <div className="stack-sm">
      <form
        className="stack-sm"
        onSubmit={(e) => {
          e.preventDefault();
          run(1);
        }}
      >
        <div>
          <label htmlFor="scope">Search scope</label>
          <input
            id="scope"
            type="text"
            value={scope}
            onChange={(e) => setScope(e.target.value)}
            placeholder="For example: Norfolk government departments"
            maxLength={150}
            required
            disabled={!configured}
          />
          <div className="row" style={{ marginTop: 8 }}>
            {EXAMPLES.map((ex) => (
              <button key={ex} type="button" className="btn btn-sm" onClick={() => setScope(ex)} disabled={!configured}>
                {ex}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label htmlFor="collect">Data to collect</label>
          <textarea id="collect" value={collect} onChange={(e) => setCollect(e.target.value)} maxLength={600} disabled={!configured} />
          <p className="hint">
            Mentioning &ldquo;events&rdquo; adds an events keyword to the search and looks for upcoming events on the page. Each search handles up to
            10 results, so you can go step by step.
          </p>
        </div>
        <div className="row">
          <button type="submit" className="btn btn-primary" disabled={pending || !configured || scope.trim().length < 3}>
            {pending ? "Searching…" : "Search"}
          </button>
          {outcome?.ok ? (
            <button type="button" className="btn" disabled={pending} onClick={() => run(outcome.nextStart)}>
              Next 10 results
            </button>
          ) : null}
        </div>
      </form>

      {pending ? (
        <div className="notice notice-info" role="status">
          Searching and reading public pages politely, one site at a time. This can take up to a minute.
        </div>
      ) : null}

      {outcome && !outcome.ok ? (
        <div className="notice notice-error" role="alert">
          {outcome.error}
        </div>
      ) : null}

      {outcome?.ok ? (
        <div className="stack-sm">
          <div className="notice notice-ok" role="status">
            <strong>{outcome.added} new</strong> saved from {outcome.hits} results ({outcome.items.length - outcome.added} already
            stored). Results {outcome.startIndex} to {outcome.startIndex + 9} for &ldquo;{outcome.query}&rdquo; via {outcome.provider}.{" "}
            <Link href="/results">Review in Results</Link>
          </div>
          <div className="found">
            {outcome.items.map((it, i) => (
              <div key={`${it.name}-${i}`} className={it.outcome === "added" ? "found-item" : "found-item dup"}>
                <div className="row">
                  <strong>{it.name}</strong>
                  <span className={`badge badge-${it.category}`}>{CATEGORY_LABELS[it.category as Category]}</span>
                  {it.outcome === "duplicate" ? <span className="badge">Already stored</span> : null}
                  {it.outcome === "updated" ? <span className="badge">Already stored, event added</span> : null}
                </div>
                <div className="small email-cell">{it.contact || "No email found"}</div>
                {it.event ? <div className="small">Event: {it.event}</div> : null}
                <div className="small muted">{it.note}</div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
