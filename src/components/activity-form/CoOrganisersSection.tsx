"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CoOrganiser, CoOrganiserStatus } from "@/lib/co-organisers";

export type InviteConfig = {
  /** The saved activity's id, or null until a draft has been saved. */
  activityId: string | null;
  /** Saves a draft first when the activity is new, without leaving the page. */
  ensureSaved: () => Promise<{ id: string } | { error: string }>;
  initial: CoOrganiser[];
};

const STATUS: Record<CoOrganiserStatus, { label: string; note: string; className: string }> = {
  pending: {
    label: "Pending",
    note: "Waiting for them to accept. If they have no account yet, the email takes them to sign up.",
    className: "bg-[#FFF4EC] text-[#B5532A]",
  },
  accepted: { label: "Accepted", note: "Can edit this activity.", className: "bg-[#E8F4F4] text-[#167C80]" },
  rejected: { label: "Rejected", note: "They declined. You can invite them again.", className: "bg-red-50 text-red-700" },
};

/** Owner only: invite someone by email to edit this activity, and see where each invite stands. */
export function InviteToManage({
  config,
  open,
  defaultEmail,
}: {
  config: InviteConfig;
  open: boolean;
  defaultEmail: string;
}) {
  const [list, setList] = useState<CoOrganiser[]>(config.initial);
  const [email, setEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const value = email ?? defaultEmail;

  async function invite() {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const saved = config.activityId ? { id: config.activityId } : await config.ensureSaved();
      if ("error" in saved) {
        setError(saved.error);
        return;
      }
      const res = await fetch(`/api/activities/${encodeURIComponent(saved.id)}/co-organisers`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email: value }),
      });
      const data = (await res.json()) as { coOrganisers?: CoOrganiser[]; error?: string };
      if (!res.ok || !data.coOrganisers) {
        setError(data.error ?? "Could not send the invite.");
        return;
      }
      setList(data.coOrganisers);
      setEmail("");
      setInfo("Invite sent.");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    if (!config.activityId) return;
    setError(null);
    const res = await fetch(`/api/activities/${encodeURIComponent(config.activityId)}/co-organisers/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) setList((l) => l.filter((c) => c.id !== id));
    else setError("Could not remove that person.");
  }

  if (!open && list.length === 0) return null;

  return (
    <div className="space-y-3 rounded-xl border border-[#E3EEEE] bg-[#F7FBFB] p-3" data-testid="invite-to-manage">
      {open && (
        <div className="space-y-2">
          <Label htmlFor="coorg-email">Invite by email</Label>
          <div className="flex gap-2">
            <Input
              id="coorg-email"
              type="email"
              value={value}
              onChange={(e) => setEmail(e.target.value)}
              className="h-11 flex-1 rounded-xl bg-white"
              placeholder="name@example.com"
            />
            <Button type="button" className="h-11" disabled={busy || !value.includes("@")} onClick={() => void invite()}>
              {busy ? "Sending…" : "Invite to manage"}
            </Button>
          </div>
          <p className="text-xs text-[#6B7C7D]">
            Permission: can edit this activity. They can’t delete it or change the profile it is posted under. A new
            activity is saved as a draft first.
          </p>
        </div>
      )}
      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
      {info && (
        <p className="text-sm text-[#167C80]" role="status">
          {info}
        </p>
      )}
      {list.length > 0 && (
        <ul className="divide-y divide-[#E3EEEE] rounded-xl border border-[#E3EEEE] bg-white">
          {list.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="block truncate">{c.email}</span>
                <span className="block text-xs text-[#6B7C7D]">{STATUS[c.status].note}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS[c.status].className}`}>{STATUS[c.status].label}</span>
                <Button type="button" variant="ghost" size="xs" onClick={() => void remove(c.id)}>
                  Remove
                </Button>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
