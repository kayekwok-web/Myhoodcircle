"use client";

import { create } from "zustand";
import { createDefaultFilters } from "@/lib/filters";
import type { FilterState } from "@/lib/types";

interface DiscoveryFilterStore {
  filters: FilterState;
  setFilters: (next: FilterState) => void;
  resetFilters: () => void;
}

export const useDiscoveryFilters = create<DiscoveryFilterStore>((set) => ({
  filters: createDefaultFilters(),
  setFilters: (next) => set({ filters: next }),
  resetFilters: () => set({ filters: createDefaultFilters() }),
}));
