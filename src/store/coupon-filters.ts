"use client";

import { create } from "zustand";
import type { SearchLocation } from "@/lib/types";

export interface CouponFilterState {
  keyword: string;
  where: SearchLocation | null;
  type: "all" | "ongoing" | "surprise";
}

export const defaultCouponFilters: CouponFilterState = {
  keyword: "",
  where: {
    label: "Wymondham, Norfolk",
    lat: 52.5703,
    lng: 1.1157,
    kind: "town",
  },
  type: "all",
};

interface CouponFilterStore {
  filters: CouponFilterState;
  setFilters: (next: CouponFilterState) => void;
  resetFilters: () => void;
}

export const useCouponFilters = create<CouponFilterStore>((set) => ({
  filters: defaultCouponFilters,
  setFilters: (next) => set({ filters: next }),
  resetFilters: () => set({ filters: defaultCouponFilters }),
}));

export function filterCoupons<
  T extends {
    title: string;
    merchantName: string;
    offer: string;
    type: "ongoing" | "surprise";
  },
>(items: T[], filters: CouponFilterState): T[] {
  const q = filters.keyword.trim().toLowerCase();
  return items.filter((c) => {
    if (filters.type !== "all" && c.type !== filters.type) return false;
    if (!q) return true;
    const hay = `${c.title} ${c.merchantName} ${c.offer}`.toLowerCase();
    return hay.includes(q);
  });
}
