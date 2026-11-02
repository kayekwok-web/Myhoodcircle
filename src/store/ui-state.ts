"use client";

import { create } from "zustand";

interface UiState {
  homeScrollY: number;
  setHomeScrollY: (y: number) => void;
}

/** Preserves homepage scroll when navigating to activity / filters. */
export const useUiState = create<UiState>((set) => ({
  homeScrollY: 0,
  setHomeScrollY: (y) => set({ homeScrollY: y }),
}));
