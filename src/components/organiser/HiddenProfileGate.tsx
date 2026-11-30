"use client";

import { useEffect, useState } from "react";
import { EmailVerifier } from "@/components/organiser/EmailVerifier";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import type { OrganiserProfile } from "@/lib/organiser-types";

type Stage = "choose" | "email" | "confirm_remove" | "sent";

/**
 * Blocks the page for an owner whose organiser profile was hidden by the yearly
 * check, until they pick one of the three ways forward.
 */
export function HiddenProfileGate() {
  const [hidden, setHidden] = useState<OrganiserProfile[]>([]);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [stage, setStage] = useState<Stage>("choose");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/organiser-profiles/hidden", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { hidden?: OrganiserProfile[] }) => setHidden(data.hidden ?? []))
      .catch(() => setHidden([]));
  }, []);

  const current = hidden.find((p) => !dismissed.includes(p.id));
  if (!current) return null;

  function next() {
    setStage("choose");
    setEmail("");
    setError(null);
  }

  async function act(body: Record<string, string>): Promise<boolean> {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/organiser-profiles/${current!.id}/unhide`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
        return false;
      }
      return true;
    } catch {
      setError("Could not reach the server.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open onOpenChange={() => undefined}>
      <DialogContent showCloseButton={false} className="sm:max-w-md" data-testid="verify-profile-dialog">
        <DialogHeader>
          <DialogTitle>Please verify {current.organiserName}</DialogTitle>
          <DialogDescription>
            This profile and its activities are hidden until you confirm you still work there. Nothing has been deleted.
          </DialogDescription>
        </DialogHeader>

        {stage === "choose" && (
          <div className="flex flex-col gap-2">
            <Button
              className="h-11 bg-[#167C80] hover:bg-[#126568]"
              disabled={busy}
              onClick={() => void act({ action: "send_link" }).then((ok) => ok && setStage("sent"))}
            >
              Send verification link
            </Button>
            <Button variant="outline" className="h-11" onClick={() => setStage("email")}>
              Use a different email
            </Button>
            <Button variant="outline" className="h-11" onClick={() => setStage("confirm_remove")}>
              I no longer work here
            </Button>
          </div>
        )}

        {stage === "sent" && (
          <div className="space-y-3">
            <p className="text-sm">
              We sent a link to <strong>{current.email}</strong>. Open it to bring {current.organiserName} back.
            </p>
            <Button variant="outline" onClick={() => { setDismissed((d) => [...d, current.id]); next(); }}>
              Close
            </Button>
          </div>
        )}

        {stage === "email" && (
          <div className="space-y-3">
            <EmailVerifier
              idPrefix="gate-email"
              email={email}
              onEmailChange={setEmail}
              organiserName={current.organiserName}
              onVerified={(verified) =>
                void act({ action: "change_email", email: verified }).then((ok) => {
                  if (!ok) return;
                  setHidden((list) => list.filter((p) => p.id !== current.id));
                  next();
                })
              }
            />
            <Button variant="outline" onClick={next}>
              Back
            </Button>
          </div>
        )}

        {stage === "confirm_remove" && (
          <div className="space-y-3">
            <p className="text-sm">
              Remove <strong>{current.organiserName}</strong> from your account? Its activities become drafts and its coupons stay paused.
            </p>
            <div className="flex gap-2">
              <Button
                variant="destructive"
                disabled={busy}
                onClick={() =>
                  void act({ action: "remove" }).then((ok) => {
                    if (!ok) return;
                    setHidden((list) => list.filter((p) => p.id !== current.id));
                    next();
                  })
                }
              >
                Yes, remove it
              </Button>
              <Button variant="outline" onClick={next}>
                Back
              </Button>
            </div>
          </div>
        )}

        {error && (
          <p className="text-sm text-red-600" role="alert">
            {error}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
