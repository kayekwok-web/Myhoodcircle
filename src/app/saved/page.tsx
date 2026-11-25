"use client";

import { useMemo } from "react";
import { ActivityCard } from "@/components/activity/ActivityCard";
import { AppShell } from "@/components/layout/AppShell";
import { activities } from "@/lib/data";
import { useDiscoveryFilters } from "@/store/discovery-filters";
import { useSavedHydrated, useSavedStore } from "@/store/saved";

export default function SavedPage() {
  const hydrated = useSavedHydrated();
  const ids = useSavedStore((s) => s.ids);
  const where = useDiscoveryFilters((s) => s.filters.where);
  const saved = useMemo(
    () => activities.filter((a) => ids.includes(a.id)),
    [ids],
  );

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-5">
        <header>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Saved / Useful
          </h1>
          <p className="mt-2 text-sm text-[#5A6A6B]">
            Hearts save activities here. When you are signed in, a like also
            subscribes you to in-app updates if the organiser changes key details.
          </p>
        </header>

        {!hydrated ? (
          <div className="rounded-2xl border border-[#E3EEEE] bg-white/70 px-4 py-10 text-center text-sm text-[#5A6A6B]">
            Loading saved activities…
          </div>
        ) : saved.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#C9DADB] bg-white/70 px-4 py-10 text-center">
            <p className="font-[family-name:var(--font-display)] text-lg font-bold text-[#14383A]">
              Nothing saved yet
            </p>
            <p className="mt-2 text-sm text-[#5A6A6B]">
              Tap the heart on an activity card to keep it here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {saved.map((activity) => (
              <ActivityCard
                key={activity.id}
                activity={activity}
                where={where}
              />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
