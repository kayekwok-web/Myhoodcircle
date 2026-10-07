"use client";

import { create } from "zustand";
import { defaultFilters } from "@/lib/filters";
import type { FilterState } from "@/lib/types";

interface DiscoveryFilterStore {
  filters: FilterState;
  setFilters: (next: FilterState) => void;
  resetFilters: () => void;
}

export const useDiscoveryFilters = create<DiscoveryFilterStore>((set) => ({
  filters: defaultFilters,
  setFilters: (next) => set({ filters: next }),
  resetFilters: () => set({ filters: defaultFilters }),
}));
