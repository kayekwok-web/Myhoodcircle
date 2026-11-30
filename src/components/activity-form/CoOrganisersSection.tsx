"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CoOrganiser } from "@/lib/co-organisers";

/** Owner only. Invites need a saved activity, so a new one asks for a draft first. */
export function CoOrganisersSection({
  activityId,
  initial,
}: {
  activityId: string | null;
  initial: CoOrganiser[];
}) {
  const [list, setList] = useState<CoOrganiser[]>(initial);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  if (!activityId) {
    return (
      <p className="text-sm text-[#5A6A6B]">
        Save a draft first, then you can invite co-organisers by email. They can edit the details and cancel, but not
        delete or change who posts it.
      </p>
    );
  }

  async function invite() {
    setBusy(true);
    setError(null);
    setInfo(null);
    try {
      const res = await fetch(`/api/activities/${encodeURIComponent(activityId!)}/co-organisers`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email }),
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
    setError(null);
    const res = await fetch(`/api/activities/${encodeURIComponent(activityId!)}/co-organisers/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) setList((l) => l.filter((c) => c.id !== id));
    else setError("Could not remove that person.");
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-[#5A6A6B]">
        Co-organisers can edit the details and cancel the activity. They can’t delete it, change who posts it, or touch coupons.
      </p>
      <div className="space-y-2">
        <Label htmlFor="coorg-email">Invite by email</Label>
        <div className="flex gap-2">
          <Input
            id="coorg-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-11 flex-1 rounded-xl"
            placeholder="name@example.com"
          />
          <Button type="button" className="h-11" disabled={busy || !email.includes("@")} onClick={() => void invite()}>
            Invite
          </Button>
        </div>
      </div>
      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
      {info && <p className="text-sm text-[#167C80]">{info}</p>}
      {list.length > 0 && (
        <ul className="divide-y divide-[#E3EEEE] rounded-xl border border-[#E3EEEE]">
          {list.map((c) => (
            <li key={c.id} className="flex items-center justify-between gap-2 px-3 py-2 text-sm">
              <span className="min-w-0 truncate">{c.email}</span>
              <span className="flex items-center gap-2">
                <span
                  className={
                    c.status === "accepted"
                      ? "rounded-full bg-[#E8F4F4] px-2 py-0.5 text-xs text-[#167C80]"
                      : "rounded-full bg-[#FFF4EC] px-2 py-0.5 text-xs text-[#B5532A]"
                  }
                >
                  {c.status === "accepted" ? "Accepted" : "Pending"}
                </span>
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
