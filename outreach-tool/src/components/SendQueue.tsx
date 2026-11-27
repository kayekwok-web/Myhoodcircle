"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { stepQueueAction } from "@/app/actions";
import type { QueueProgress } from "@/lib/sending";

export const QUEUE_KICK_EVENT = "outreach:queue-kick";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type Props = {
  initial: QueueProgress;
  gapMs: number;
  batchSize: number;
};

export function SendQueue({ initial, gapMs, batchSize }: Props) {
  const router = useRouter();
  const [live, setLive] = useState<{ base: QueueProgress; value: QueueProgress } | null>(null);
  const [looping, setLooping] = useState(false);
  const [pausing, setPausing] = useState(false);
  const [error, setError] = useState("");
  const loopActive = useRef(false);
  const stopRequested = useRef(false);
  const progress = live && live.base === initial ? live.value : initial;
  const dry = progress.mode === "dry-run";
  const baseRef = useRef(initial);

  useEffect(() => {
    baseRef.current = initial;
  }, [initial]);

  const drive = useCallback(async () => {
    if (loopActive.current) return;
    loopActive.current = true;
    stopRequested.current = false;
    setLooping(true);
    setPausing(false);
    setError("");
    try {
      while (!stopRequested.current) {
        const step = await stepQueueAction();
        if (!step.ok) {
          setError(step.error);
          break;
        }
        const next = (step as unknown as { progress: QueueProgress }).progress;
        setLive({ base: baseRef.current, value: next });
        if (!next.active) break;
        await sleep(Math.max(next.waitMs, 500) + 200);
      }
    } finally {
      loopActive.current = false;
      setLooping(false);
      setPausing(false);
      router.refresh();
    }
  }, [router]);

  useEffect(() => {
    const onKick = () => void drive();
    window.addEventListener(QUEUE_KICK_EVENT, onKick);
    return () => {
      window.removeEventListener(QUEUE_KICK_EVENT, onKick);
      stopRequested.current = true;
    };
  }, [drive]);

  if (!progress.active && !looping && progress.runs.length === 0) return null;

  return (
    <section className="card stack-sm" aria-label="Send queue">
      <div className="row-between">
        <div>
          <h2>Send queue</h2>
          <p className="muted small">
            {progress.active
              ? `${progress.queued} email${progress.queued === 1 ? "" : "s"} waiting across all campaigns, ${
                  batchSize === 1
                    ? `sent one at a time, ${Math.round(gapMs / 1000)} seconds apart (about ${Math.round(60000 / gapMs)} a minute in total).`
                    : `sent in batches of ${batchSize}.`
                }`
              : "Nothing is waiting. Every campaign you start joins this one queue."}
          </p>
        </div>
        <div className="row">
          {looping ? (
            <button
              className="btn btn-sm"
              type="button"
              disabled={pausing}
              onClick={() => {
                stopRequested.current = true;
                setPausing(true);
              }}
            >
              {pausing ? "Pausing…" : "Pause"}
            </button>
          ) : progress.active ? (
            <button className="btn btn-primary btn-sm" type="button" onClick={() => void drive()}>
              Resume sending
            </button>
          ) : null}
        </div>
      </div>

      {progress.active ? (
        <div className={`notice ${looping ? "notice-info" : "notice-warn"} small`} role="status">
          {looping
            ? `${dry ? "Dry-run is working through the queue." : "Sending."} Keep this page open until it finishes. ${progress.message}`.trim()
            : "Paused. Nothing more is sent until you press Resume sending. The queue is kept if you close this page."}
        </div>
      ) : progress.message ? (
        <div className="notice notice-info small" role="status">
          {progress.message}
        </div>
      ) : null}
      {error ? (
        <div className="notice notice-error" role="alert">
          {error}
        </div>
      ) : null}

      <div className="stack-sm">
        {progress.runs.slice(0, 6).map((r) => (
          <div key={r.runId} className="stack-sm" style={{ gap: 4 }}>
            <div className="row-between small">
              <strong>
                Campaign {r.campaign} (run {r.runId})
              </strong>
              <span className="muted">
                {r.done} of {r.total} processed
                {r.status === "cancelled" ? ", cancelled" : r.status === "done" ? ", finished" : ""}
              </span>
            </div>
            <div className="progress" aria-hidden="true">
              <span style={{ width: `${r.total ? Math.round((r.done / r.total) * 100) : 0}%` }} />
            </div>
            <div className="small muted">
              {r.mode === "dry-run" ? `${r.dryRun} dry-run` : `${r.sent} sent`}, {r.skipped} skipped, {r.failed} failed
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
