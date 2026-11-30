"use client";

import { create } from "zustand";
import type { SearchLocation } from "@/lib/types";

export interface CouponFilterState {
  keyword: string;
  where: SearchLocation | null;
}

export const defaultCouponFilters: CouponFilterState = {
  keyword: "",
  where: {
    label: "Wymondham, Norfolk",
    lat: 52.5703,
    lng: 1.1157,
    kind: "town",
  },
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
    otherTerms?: string;
    validUntil?: string;
  },
>(items: T[], filters: CouponFilterState): T[] {
  const q = filters.keyword.trim().toLowerCase();
  const today = new Date().toLocaleDateString("en-CA");
  return items.filter((c) => {
    if (c.validUntil && c.validUntil < today) return false;
    if (!q) return true;
    const hay = `${c.title} ${c.merchantName} ${c.offer} ${c.otherTerms ?? ""}`.toLowerCase();
    return hay.includes(q);
  });
}
