"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface SavedState {
  ids: string[];
  toggle: (id: string) => void;
  has: (id: string) => boolean;
  mergeIds: (ids: string[]) => void;
}

async function syncLike(activityId: string, liked: boolean) {
  try {
    await fetch("/api/activities/like", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ activityId, liked }),
    });
  } catch {
    /* local heart still works offline / signed-out */
  }
}

export const useSavedStore = create<SavedState>()(
  persist(
    (set, get) => ({
      ids: [],
      toggle: (id) => {
        const liked = !get().ids.includes(id);
        set((state) => ({
          ids: liked
            ? [...state.ids, id]
            : state.ids.filter((x) => x !== id),
        }));
        void syncLike(id, liked);
      },
      has: (id) => get().ids.includes(id),
      mergeIds: (incoming) =>
        set((state) => {
          const next = new Set([...state.ids, ...incoming]);
          return { ids: [...next] };
        }),
    }),
    {
      name: "mhc-saved-activities",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
    },
  ),
);

/** Wait for localStorage rehydrate so Saved / heart UI is not overwritten. */
export function useSavedHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const api = useSavedStore.persist;
    if (!api) {
      setHydrated(true);
      return;
    }

    const unsub = api.onFinishHydration(() => {
      setHydrated(true);
    });

    if (api.hasHydrated()) {
      setHydrated(true);
    } else {
      void Promise.resolve(api.rehydrate()).then(() => {
        setHydrated(true);
      });
    }

    return unsub;
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    void fetch("/api/activities/like")
      .then((r) => r.json())
      .then((data: { ids?: string[] }) => {
        if (data.ids?.length) useSavedStore.getState().mergeIds(data.ids);
      })
      .catch(() => undefined);
  }, [hydrated]);

  return hydrated;
}
