"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

/**
 * Asks for an email, sends a 6-digit code and checks it. An address that is
 * already verified on the account passes without a code. The email itself is
 * private: it is never shown to other people.
 */
export function EmailVerifier({
  email,
  onEmailChange,
  organiserName,
  onVerified,
  idPrefix = "email",
  label = "Email (private, never shown publicly)",
}: {
  email: string;
  label?: string;
  onEmailChange: (email: string) => void;
  organiserName?: string;
  onVerified: (email: string) => void;
  idPrefix?: string;
}) {
  const [rawStage, setStage] = useState<"enter" | "code" | "verified">("enter");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cooldown, setCooldown] = useState(0);
  const [checked, setChecked] = useState("");
  const stage = email.trim().toLowerCase() === checked ? rawStage : "enter";

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function send() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/organiser-profiles/email-code", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, organiserName }),
      });
      const data = (await res.json()) as { status?: string; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not send the code.");
        return;
      }
      setChecked(email.trim().toLowerCase());
      if (data.status === "verified") {
        setStage("verified");
        onVerified(email.trim().toLowerCase());
        return;
      }
      setStage("code");
      setCooldown(30);
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/organiser-profiles/email-code/verify", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "That code didn't work.");
        return;
      }
      setStage("verified");
      onVerified(email.trim().toLowerCase());
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-2">
      <Label htmlFor={`${idPrefix}-address`}>{label}</Label>
      <div className="flex gap-2">
        <Input
          id={`${idPrefix}-address`}
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => onEmailChange(e.target.value)}
          className="h-11 flex-1 rounded-xl"
          placeholder="name@organisation.org"
        />
        {stage !== "verified" && (
          <Button
            type="button"
            variant="outline"
            className="h-11"
            disabled={busy || !email.includes("@") || (stage === "code" && cooldown > 0)}
            onClick={() => void send()}
          >
            {stage === "code" ? (cooldown > 0 ? `Resend in ${cooldown}s` : "Resend code") : "Send code"}
          </Button>
        )}
      </div>
      {stage === "code" && (
        <div className="flex gap-2">
          <Input
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            aria-label="6-digit code"
            placeholder="6-digit code"
            className="h-11 w-40 rounded-xl tracking-widest"
          />
          <Button type="button" className="h-11" disabled={busy || code.length !== 6} onClick={() => void verify()}>
            Verify
          </Button>
        </div>
      )}
      {stage === "code" && (
        <p className="text-xs text-[#5A6A6B]">We sent a code to this address. It expires in 15 minutes.</p>
      )}
      {stage === "verified" && <p className="text-sm font-medium text-[#167C80]">✓ Email verified</p>}
      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
