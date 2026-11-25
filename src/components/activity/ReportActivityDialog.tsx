"use client";

import { useState } from "react";
import { Flag } from "lucide-react";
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
import type { Activity } from "@/lib/types";

const REASON_OPTIONS = [
  { value: "wrong_info", label: "Wrong information" },
  { value: "spam", label: "Spam" },
  { value: "inappropriate", label: "Inappropriate" },
  { value: "dead_link", label: "Dead or broken link" },
  { value: "other", label: "Other" },
] as const;

type Reason = (typeof REASON_OPTIONS)[number]["value"];

export function ReportActivityButton({ activity }: { activity: Activity }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<Reason | "">("");
  const [details, setDetails] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "done" | "error">(
    "idle",
  );
  const [error, setError] = useState("");

  function resetForm() {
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
      const res = await fetch("/api/activities/report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activityId: activity.id,
          activitySlug: activity.slug,
          activityName: activity.name,
          reason,
          details: details.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
      };
      if (!res.ok) {
        setStatus("error");
        setError(data.error || "Could not submit report.");
        return;
      }
      setStatus("done");
    } catch {
      setStatus("error");
      setError("Could not submit report.");
    }
  }

  return (
    <>
      <button
        type="button"
        data-testid={`report-${activity.id}`}
        aria-label={`Report ${activity.name}`}
        title="Report"
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          resetForm();
          setOpen(true);
        }}
        className="rounded-full p-2 text-[#6B7C7D] transition hover:bg-[#F0F7F7] hover:text-[#167C80]"
      >
        <Flag className="size-5" />
      </button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) resetForm();
        }}
      >
        <DialogContent
          className="sm:max-w-md"
          onClick={(e) => e.stopPropagation()}
        >
          {status === "done" ? (
            <>
              <DialogHeader>
                <DialogTitle>Thanks for the report</DialogTitle>
                <DialogDescription>
                  We’ll review “{activity.name}” shortly. No public count is
                  shown on the listing.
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
                <DialogTitle>Report activity</DialogTitle>
                <DialogDescription>
                  Tell us what’s wrong with “{activity.name}”. Reports are
                  private.
                </DialogDescription>
              </DialogHeader>

              <fieldset className="grid gap-2">
                <legend className="text-sm font-medium text-[#14383A]">
                  Reason
                </legend>
                {REASON_OPTIONS.map((opt) => (
                  <Label
                    key={opt.value}
                    className="cursor-pointer rounded-lg border border-[#D7E4E5] px-3 py-2 font-normal has-[:checked]:border-[#167C80] has-[:checked]:bg-[#F0F7F7]"
                  >
                    <input
                      type="radio"
                      name={`report-reason-${activity.id}`}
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
                <Label htmlFor={`report-details-${activity.id}`}>
                  Details (optional)
                </Label>
                <textarea
                  id={`report-details-${activity.id}`}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  maxLength={2000}
                  rows={3}
                  placeholder="Anything that helps us check this…"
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
                  {status === "saving" ? "Sending…" : "Submit report"}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
