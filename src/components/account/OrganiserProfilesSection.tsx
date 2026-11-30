"use client";

import { useEffect, useState } from "react";
import { AddOrganiserProfileDialog } from "@/components/organiser/AddOrganiserProfileDialog";
import { KindIcon } from "@/components/organiser/kind-icon";
import { Button } from "@/components/ui/button";
import {
  MAX_CUSTOM_PROFILES,
  ORGANISER_KIND_LABELS,
  PROFILE_LIMIT_MESSAGE,
  YEARLY_CHECK_HELPER,
  domainBadge,
  publicDomain,
  type OrganiserProfile,
} from "@/lib/organiser-types";

/** Lists, edits and removes the signed-in user's organiser profiles. */
export function OrganiserProfilesSection() {
  const [profiles, setProfiles] = useState<OrganiserProfile[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<OrganiserProfile | null>(null);
  const [removing, setRemoving] = useState<OrganiserProfile | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/organiser-profiles", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { profiles?: OrganiserProfile[] }) => setProfiles(data.profiles ?? []))
      .catch(() => setProfiles([]));
  }, []);

  if (profiles === null) return null;
  const custom = profiles.filter((p) => !p.isDefault).length;
  const atLimit = custom >= MAX_CUSTOM_PROFILES;

  async function remove(profile: OrganiserProfile) {
    setError(null);
    const res = await fetch(`/api/organiser-profiles/${profile.id}`, { method: "DELETE" });
    if (!res.ok) {
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Could not remove the profile.");
      return;
    }
    setProfiles((list) => (list ?? []).filter((p) => p.id !== profile.id));
    setRemoving(null);
  }

  return (
    <section aria-label="Organiser profiles" className="space-y-3 rounded-2xl border border-[#E3EEEE] bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold text-[#14383A]">Organiser profiles</h2>
        <Button type="button" size="sm" disabled={atLimit} onClick={() => setAdding(true)}>
          Add profile
        </Button>
      </div>
      {atLimit && <p className="text-xs text-[#5A6A6B]">{PROFILE_LIMIT_MESSAGE}</p>}
      <ul className="divide-y divide-[#E3EEEE]">
        {profiles.map((p) => {
          const badge = domainBadge(
            publicDomain({ email: p.email, showDomain: p.showDomain, hidePersonalPart: p.hidePersonalPart, verifiedAt: p.verifiedAt }),
          );
          return (
            <li key={p.id} className="flex items-center gap-3 py-2">
              <KindIcon kind={p.kind} className="size-5 shrink-0 text-[#167C80]" />
              <div className="min-w-0 flex-1 text-sm">
                <p className="truncate font-medium text-[#14383A]">
                  {p.isDefault ? "Myself" : p.organiserName}
                  {badge && <span className="ml-2 text-xs text-[#167C80]">{badge}</span>}
                  {p.status === "hidden" && (
                    <span className="ml-2 rounded-full bg-[#FFF4EC] px-2 py-0.5 text-xs text-[#B5532A]">
                      Needs verifying
                    </span>
                  )}
                </p>
                <p className="truncate text-xs text-[#6B7C7D]">
                  {ORGANISER_KIND_LABELS[p.kind]} · {p.email}
                </p>
              </div>
              <Button type="button" variant="outline" size="sm" onClick={() => setEditing(p)}>
                Edit
              </Button>
              {!p.isDefault && (
                <Button type="button" variant="ghost" size="sm" onClick={() => setRemoving(p)}>
                  Remove
                </Button>
              )}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-[#6B7C7D]">{YEARLY_CHECK_HELPER}</p>
      {removing && (
        <div className="space-y-2 rounded-xl bg-[#FFF4EC] p-3 text-sm" role="alertdialog" aria-label="Remove profile">
          <p>
            Remove <strong>{removing.organiserName}</strong>? Its activities go back to drafts and its coupons are paused.
          </p>
          <div className="flex gap-2">
            <Button type="button" variant="destructive" size="sm" onClick={() => void remove(removing)}>
              Yes, remove it
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setRemoving(null)}>
              Keep it
            </Button>
          </div>
        </div>
      )}
      {error && (
        <p className="text-sm text-red-600" role="alert">
          {error}
        </p>
      )}
      <AddOrganiserProfileDialog
        key="new"
        open={adding}
        onOpenChange={setAdding}
        onCreated={(profile) => setProfiles((list) => [...(list ?? []), profile])}
      />
      {editing && (
        <AddOrganiserProfileDialog
          key={editing.id}
          open
          profile={editing}
          onOpenChange={(open) => !open && setEditing(null)}
          onCreated={(profile) => setProfiles((list) => (list ?? []).map((p) => (p.id === profile.id ? profile : p)))}
        />
      )}
    </section>
  );
}
