"use client";

import { Plus } from "lucide-react";
import { useState } from "react";
import { AddOrganiserProfileDialog } from "@/components/organiser/AddOrganiserProfileDialog";
import { Label } from "@/components/ui/label";
import {
  MAX_CUSTOM_PROFILES,
  ORGANISER_KIND_LABELS,
  PROFILE_LIMIT_MESSAGE,
  type OrganiserProfile,
} from "@/lib/organiser-types";

export const LAST_POSTING_AS_KEY = "mhc:last-posting-as";

export function rememberPostingAs(profileId: string): void {
  try {
    window.localStorage.setItem(LAST_POSTING_AS_KEY, profileId);
  } catch {
    /* storage unavailable */
  }
}

export function lastPostingAs(): string | null {
  try {
    return window.localStorage.getItem(LAST_POSTING_AS_KEY);
  } catch {
    return null;
  }
}

function optionLabel(p: OrganiserProfile): string {
  if (p.isDefault) return "Myself";
  const verified = p.kind === "government" && p.verifiedAt ? " · Verified" : "";
  return `${p.organiserName} (${ORGANISER_KIND_LABELS[p.kind]}${verified})`;
}

/** "Posting as" dropdown. Defaults to Myself and lists every profile with its type. */
export function PostingAsSelect({
  profiles,
  selectedId,
  onSelect,
  onCreated,
}: {
  profiles: OrganiserProfile[];
  selectedId: string;
  onSelect: (id: string) => void;
  onCreated: (profile: OrganiserProfile) => void;
}) {
  const [adding, setAdding] = useState(false);
  const usable = profiles.filter((p) => p.status === "active");
  const ordered = [...usable.filter((p) => p.isDefault), ...usable.filter((p) => !p.isDefault)];
  const atLimit = profiles.filter((p) => !p.isDefault).length >= MAX_CUSTOM_PROFILES;
  const selected = ordered.find((p) => p.id === selectedId);

  return (
    <section className="space-y-2" aria-labelledby="posting-as-label">
      <Label id="posting-as-label" htmlFor="posting-as" className="text-sm font-semibold text-[#14383A]">
        Posting as
      </Label>
      <div className="flex flex-wrap items-center gap-2">
        {selected?.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={selected.logoUrl} alt="" className="size-9 rounded-lg border border-[#E3EEEE] object-cover" />
        )}
        <select
          id="posting-as"
          value={selected?.id ?? ""}
          onChange={(e) => onSelect(e.target.value)}
          className="mhc-select h-11 min-w-0 flex-1 rounded-xl border border-input bg-background px-3 text-base sm:max-w-md"
        >
          {ordered.map((p) => (
            <option key={p.id} value={p.id}>
              {optionLabel(p)}
            </option>
          ))}
        </select>
        <span title={atLimit ? PROFILE_LIMIT_MESSAGE : undefined}>
          <button
            type="button"
            disabled={atLimit}
            aria-disabled={atLimit}
            title={atLimit ? PROFILE_LIMIT_MESSAGE : undefined}
            onClick={() => setAdding(true)}
            className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-dashed border-[#167C80] px-3 text-sm font-medium text-[#167C80] hover:bg-[#E8F4F4] disabled:cursor-not-allowed disabled:border-[#D7E4E5] disabled:text-[#8A9A9B] disabled:hover:bg-transparent"
          >
            <Plus className="size-4" /> Add organiser profile
          </button>
        </span>
      </div>
      {atLimit && <p className="text-xs text-[#5A6A6B]">{PROFILE_LIMIT_MESSAGE}</p>}
      <AddOrganiserProfileDialog
        open={adding}
        onOpenChange={setAdding}
        onCreated={onCreated}
      />
    </section>
  );
}
