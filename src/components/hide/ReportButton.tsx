"use client";

import { Flag } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { REPORT_REASONS, type ReportKind } from "@/lib/report-reasons";

export function ReportButton({
  kind,
  itemId,
}: {
  kind: ReportKind;
  itemId: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "done">("idle");
  const [error, setError] = useState("");

  function reset() {
    setReason("");
    setDetails("");
    setStatus("idle");
    setError("");
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!reason) {
      setError("Choose a reason.");
      return;
    }
    setStatus("saving");
    setError("");
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, itemId, reason, details: details.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setStatus("idle");
        setError(data.error ?? "Could not send report.");
        return;
      }
      setStatus("done");
    } catch {
      setStatus("idle");
      setError("Could not send report.");
    }
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="icon"
        data-testid="report-button"
        aria-label={`Report this ${kind}`}
        title="Report"
        onClick={() => {
          reset();
          setOpen(true);
        }}
        className="size-10 border-[#D7E4E5]"
      >
        <Flag />
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) reset();
        }}
      >
        <DialogContent className="sm:max-w-md">
          {status === "done" ? (
            <>
              <DialogHeader>
                <DialogTitle>Thanks for the report</DialogTitle>
                <DialogDescription>
                  We&rsquo;ll take a look. Nobody sees who reported.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <Button type="button" onClick={() => setOpen(false)}>
                  Close
                </Button>
              </DialogFooter>
            </>
          ) : (
            <form onSubmit={onSubmit} className="grid gap-4">
              <DialogHeader>
                <DialogTitle>Report this {kind}</DialogTitle>
                <DialogDescription>
                  What&rsquo;s wrong? Reports are private.
                </DialogDescription>
              </DialogHeader>

              <fieldset className="grid gap-2">
                <legend className="sr-only">Reason</legend>
                {REPORT_REASONS[kind].map((opt) => (
                  <Label
                    key={opt.value}
                    className="min-h-11 cursor-pointer rounded-lg border border-[#D7E4E5] px-3 font-normal has-[:checked]:border-[#167C80] has-[:checked]:bg-[#F0F7F7]"
                  >
                    <input
                      type="radio"
                      name={`report-reason-${itemId}`}
                      value={opt.value}
                      checked={reason === opt.value}
                      onChange={() => setReason(opt.value)}
                      className="size-4 accent-[#167C80]"
                    />
                    {opt.label}
                  </Label>
                ))}
              </fieldset>

              <div className="grid gap-1.5">
                <Label htmlFor={`report-details-${itemId}`}>
                  Details (optional)
                </Label>
                <textarea
                  id={`report-details-${itemId}`}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  maxLength={2000}
                  rows={3}
                  className="w-full resize-y rounded-lg border border-[#D7E4E5] bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-[#167C80] focus-visible:ring-3 focus-visible:ring-[#167C80]/25"
                />
              </div>

              {error && (
                <p className="text-sm text-red-700" role="alert">
                  {error}
                </p>
              )}

              <DialogFooter>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" disabled={status === "saving" || !reason}>
                  {status === "saving" ? "Sending…" : "Send report"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
