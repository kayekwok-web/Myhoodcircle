"use client";

import { useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface SavedState {
  ids: string[];
  toggle: (id: string) => void;
  has: (id: string) => boolean;
}

export const useSavedStore = create<SavedState>()(
  persist(
    (set, get) => ({
      ids: [],
      toggle: (id) =>
        set((state) => ({
          ids: state.ids.includes(id)
            ? state.ids.filter((x) => x !== id)
            : [...state.ids, id],
        })),
      has: (id) => get().ids.includes(id),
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

  return hydrated;
}
