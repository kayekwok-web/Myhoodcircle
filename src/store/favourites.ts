"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface FavouritesState {
  keys: string[];
  toggle: (key: string) => void;
  /** Merge hearts with the account's saved activities when signed in. */
  syncWithAccount: () => Promise<void>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function postedActivityId(key: string): string | null {
  const id = key.startsWith("activity:") ? key.slice("activity:".length) : "";
  return UUID.test(id) ? id : null;
}

function pushLikes(change: { add?: string[]; remove?: string[] }) {
  void fetch("/api/likes", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(change),
  }).catch(() => undefined);
}

let synced = false;

/**
 * Hearts are saved on this device. For activities posted by neighbours they are
 * also saved to the account when signed in, so the organiser's "people saved
 * this" count and change notices work.
 */
export const useFavourites = create<FavouritesState>()(
  persist(
    (set, get) => ({
      keys: [],
      toggle: (key) => {
        const wasSaved = get().keys.includes(key);
        set((s) => ({
          keys: wasSaved ? s.keys.filter((k) => k !== key) : [...s.keys, key],
        }));
        const id = postedActivityId(key);
        if (id) pushLikes(wasSaved ? { remove: [id] } : { add: [id] });
      },
      syncWithAccount: async () => {
        if (synced) return;
        synced = true;
        try {
          const res = await fetch("/api/likes", { cache: "no-store" });
          const data = (await res.json()) as { signedIn?: boolean; activityIds?: string[] };
          if (!data.signedIn) {
            synced = false;
            return;
          }
          const server = new Set(data.activityIds ?? []);
          const local = get().keys;
          const missingOnServer = local
            .map(postedActivityId)
            .filter((id): id is string => id !== null && !server.has(id));
          if (missingOnServer.length > 0) pushLikes({ add: missingOnServer });
          const missingLocally = [...server]
            .map((id) => `activity:${id}`)
            .filter((key) => !local.includes(key));
          if (missingLocally.length > 0) set({ keys: [...local, ...missingLocally] });
        } catch {
          synced = false;
        }
      },
    }),
    {
      name: "mhc-favourites",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      partialize: (state) => ({ keys: state.keys }),
    },
  ),
);
