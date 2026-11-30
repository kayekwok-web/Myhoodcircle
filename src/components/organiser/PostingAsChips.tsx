"use client";

import { ChevronDown, Plus } from "lucide-react";
import { useState } from "react";
import { AddOrganiserProfileDialog } from "@/components/organiser/AddOrganiserProfileDialog";
import { KindIcon } from "@/components/organiser/kind-icon";
import { domainBadge, publicDomain, MAX_CUSTOM_PROFILES, PROFILE_LIMIT_MESSAGE, type OrganiserProfile } from "@/lib/organiser-types";
import { cn } from "@/lib/utils";

const VISIBLE_CHIPS = 4;

function chipDomain(profile: OrganiserProfile): string | null {
  return domainBadge(
    publicDomain({ email: profile.email, showDomain: profile.showDomain, verifiedAt: profile.verifiedAt }),
  );
}

function Chip({ profile, selected, onSelect }: { profile: OrganiserProfile; selected: boolean; onSelect: () => void }) {
  const badge = chipDomain(profile);
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onSelect}
      className={cn(
        "inline-flex min-h-10 items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition",
        selected ? "border-[#167C80] bg-[#E8F4F4] text-[#14383A]" : "border-[#D7E4E5] bg-white text-[#3D5051] hover:border-[#167C80]/50",
      )}
    >
      <KindIcon kind={profile.kind} className="size-4 shrink-0 text-[#167C80]" />
      <span className="font-medium">{profile.isDefault ? "Myself" : profile.organiserName}</span>
      {badge && <span className="text-xs text-[#167C80]">{badge}</span>}
    </button>
  );
}

/** "Posting as" chip row: Myself, then profiles (4 shown, the rest under "More"), then the add button. */
export function PostingAsChips({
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
  const [more, setMore] = useState(false);
  const usable = profiles.filter((p) => p.status === "active");
  const custom = usable.filter((p) => !p.isDefault);
  const myself = usable.find((p) => p.isDefault);
  const first = [...(myself ? [myself] : []), ...custom].slice(0, VISIBLE_CHIPS);
  const rest = [...(myself ? [myself] : []), ...custom].slice(VISIBLE_CHIPS);
  const atLimit = profiles.filter((p) => !p.isDefault).length >= MAX_CUSTOM_PROFILES;
  const selectedInRest = rest.some((p) => p.id === selectedId);

  return (
    <section className="space-y-2" aria-labelledby="posting-as-label">
      <h2 id="posting-as-label" className="text-sm font-semibold text-[#14383A]">
        Posting as
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        {first.map((p) => (
          <Chip key={p.id} profile={p} selected={selectedId === p.id} onSelect={() => onSelect(p.id)} />
        ))}
        {rest.length > 0 && (
          <div className="relative">
            <button
              type="button"
              aria-expanded={more}
              onClick={() => setMore((v) => !v)}
              className={cn(
                "inline-flex min-h-10 items-center gap-1 rounded-full border px-3 py-1.5 text-sm",
                selectedInRest ? "border-[#167C80] bg-[#E8F4F4]" : "border-[#D7E4E5] bg-white",
              )}
            >
              More <ChevronDown className="size-4" />
            </button>
            {more && (
              <div className="absolute z-20 mt-1 flex w-72 max-w-[85vw] flex-col gap-1 rounded-xl border border-[#E3EEEE] bg-white p-2 shadow-md">
                {rest.map((p) => (
                  <Chip
                    key={p.id}
                    profile={p}
                    selected={selectedId === p.id}
                    onSelect={() => {
                      onSelect(p.id);
                      setMore(false);
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        )}
        <button
          type="button"
          disabled={atLimit}
          onClick={() => setAdding(true)}
          className="inline-flex min-h-10 items-center gap-1 rounded-full border border-dashed border-[#167C80] px-3 py-1.5 text-sm font-medium text-[#167C80] hover:bg-[#E8F4F4] disabled:cursor-not-allowed disabled:border-[#D7E4E5] disabled:text-[#8A9A9B] disabled:hover:bg-transparent"
        >
          <Plus className="size-4" /> Add organiser profile
        </button>
      </div>
      {atLimit && <p className="text-xs text-[#5A6A6B]">{PROFILE_LIMIT_MESSAGE}</p>}
      <AddOrganiserProfileDialog
        open={adding}
        onOpenChange={setAdding}
        onCreated={(profile) => {
          onCreated(profile);
          onSelect(profile.id);
        }}
      />
    </section>
  );
}
