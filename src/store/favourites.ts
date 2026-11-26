"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

interface FavouritesState {
  keys: string[];
  toggle: (key: string) => void;
}

/** Hearts are saved on this device only — no account or server involved. */
export const useFavourites = create<FavouritesState>()(
  persist(
    (set) => ({
      keys: [],
      toggle: (key) =>
        set((s) => ({
          keys: s.keys.includes(key)
            ? s.keys.filter((k) => k !== key)
            : [...s.keys, key],
        })),
    }),
    {
      name: "mhc-favourites",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
    },
  ),
);
