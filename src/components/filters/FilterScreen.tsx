"use client";

import { X } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { FilterBar } from "@/components/filters/FilterBar";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { searchLocations } from "@/lib/geo";
import type { FilterState } from "@/lib/types";
import { cn } from "@/lib/utils";
import {
  defaultCouponFilters,
  type CouponFilterState,
} from "@/store/coupon-filters";

const emptySubscribe = () => () => {};

/**
 * Full-screen filter experience. Activity and coupon modes stay separate;
 * each mode keeps its own grouped filter contents.
 */
export function FilterScreen({
  open,
  mode = "activity",
  activityFilters,
  onActivityChange,
  couponFilters,
  onCouponChange,
  onClose,
  onShowResults,
}: {
  open: boolean;
  mode?: "activity" | "coupon" | "combined";
  activityFilters: FilterState;
  onActivityChange: (next: FilterState) => void;
  couponFilters: CouponFilterState;
  onCouponChange: (next: CouponFilterState) => void;
  onClose: () => void;
  onShowResults: () => void;
}) {
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!mounted || !open) return null;

  return createPortal(
    <FilterScreenBody
      key={`${mode}-${open}`}
      mode={mode}
      activityFilters={activityFilters}
      onActivityChange={onActivityChange}
      couponFilters={couponFilters}
      onCouponChange={onCouponChange}
      onClose={onClose}
      onShowResults={onShowResults}
    />,
    document.body,
  );
}

function CouponFilterFields({
  draftCoupon,
  setDraftCoupon,
}: {
  draftCoupon: CouponFilterState;
  setDraftCoupon: (next: CouponFilterState) => void;
}) {
  const [whereQuery, setWhereQuery] = useState(
    draftCoupon.where?.label ?? "",
  );
  const locationHits = searchLocations(whereQuery);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div className="space-y-2">
        <Label htmlFor="coupon-keyword">Search coupons</Label>
        <Input
          id="coupon-keyword"
          value={draftCoupon.keyword}
          onChange={(e) =>
            setDraftCoupon({ ...draftCoupon, keyword: e.target.value })
          }
          placeholder="e.g. chocolate, bakery"
          className="h-12 rounded-xl text-base"
        />
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold text-[#14383A]">Type</p>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ["all", "All"],
              ["ongoing", "Ongoing"],
              ["surprise", "Surprise"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={
                draftCoupon.type === id
                  ? "min-h-11 rounded-full border border-[#167C80] bg-[#167C80] px-4 text-sm font-semibold text-white"
                  : "min-h-11 rounded-full border border-[#D7E4E5] bg-white px-4 text-sm font-semibold text-[#14383A]"
              }
              onClick={() => setDraftCoupon({ ...draftCoupon, type: id })}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <div className="space-y-2">
        <Label htmlFor="coupon-where">Where</Label>
        <Input
          id="coupon-where"
          value={whereQuery}
          onChange={(e) => setWhereQuery(e.target.value)}
          placeholder="Postcode, town or place"
          className="h-12 rounded-xl text-base"
        />
        <div className="grid gap-1">
          {locationHits.map((loc) => (
            <button
              key={loc.label}
              type="button"
              className="rounded-xl border border-[#E3EEEE] px-3 py-3 text-left text-sm font-medium hover:border-[#167C80]/40"
              onClick={() => {
                setDraftCoupon({ ...draftCoupon, where: loc });
                setWhereQuery(loc.label);
              }}
            >
              {loc.label}
            </button>
          ))}
        </div>
      </div>
      <button
        type="button"
        className="text-sm font-semibold text-[#167C80] underline"
        onClick={() => {
          setDraftCoupon(defaultCouponFilters);
          setWhereQuery(defaultCouponFilters.where?.label ?? "");
        }}
      >
        Reset coupon filters
      </button>
    </div>
  );
}

function FilterScreenBody({
  mode,
  activityFilters,
  onActivityChange,
  couponFilters,
  onCouponChange,
  onClose,
  onShowResults,
}: {
  mode: "activity" | "coupon" | "combined";
  activityFilters: FilterState;
  onActivityChange: (next: FilterState) => void;
  couponFilters: CouponFilterState;
  onCouponChange: (next: CouponFilterState) => void;
  onClose: () => void;
  onShowResults: () => void;
}) {
  const [draftActivity, setDraftActivity] = useState(activityFilters);
  const [draftCoupon, setDraftCoupon] = useState(couponFilters);

  const showActivity = mode === "activity" || mode === "combined";
  const showCoupon = mode === "coupon" || mode === "combined";

  function applyAndShow() {
    if (showActivity) onActivityChange(draftActivity);
    if (showCoupon) onCouponChange(draftCoupon);
    onShowResults();
  }

  const title =
    mode === "combined"
      ? "Filters"
      : mode === "activity"
        ? "Filter activities"
        : "Filter coupons";

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-white"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid="filter-screen"
    >
      <header className="flex items-center gap-3 border-b border-[#E3EEEE] px-4 py-3">
        <h2 className="flex-1 font-[family-name:var(--font-display)] text-xl font-bold text-[#14383A]">
          {title}
        </h2>
        <button
          type="button"
          aria-label="Close filters"
          className="inline-flex size-12 items-center justify-center rounded-xl text-[#6B7C7D] hover:bg-[#F0F7F7]"
          onClick={onClose}
        >
          <X className="size-6" />
        </button>
      </header>

      <div
        className={cn(
          "flex-1 px-4 py-4",
          mode === "activity"
            ? "overflow-y-auto lg:min-h-0 lg:overflow-hidden"
            : "overflow-y-auto",
        )}
      >
        <div
          className={cn(
            "mx-auto flex flex-col gap-8",
            mode === "activity"
              ? "max-w-3xl lg:h-full lg:max-w-6xl lg:gap-0"
              : "max-w-3xl",
          )}
        >
          {showActivity && (
            <section
              className={cn(
                "space-y-3",
                mode === "activity" && "lg:flex lg:h-full lg:min-h-0 lg:flex-col lg:space-y-0",
              )}
            >
              {mode === "combined" && (
                <h3 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#14383A]">
                  Activities
                </h3>
              )}
              <div
                className={
                  mode === "activity" ? "lg:min-h-0 lg:flex-1" : undefined
                }
              >
                <FilterBar
                  filters={draftActivity}
                  onChange={setDraftActivity}
                />
              </div>
            </section>
          )}
          {showCoupon && (
            <section
              className={
                mode === "combined"
                  ? "space-y-3 border-t border-[#E3EEEE] pt-8"
                  : "space-y-3"
              }
            >
              {mode === "combined" && (
                <h3 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#14383A]">
                  Coupons
                </h3>
              )}
              <CouponFilterFields
                draftCoupon={draftCoupon}
                setDraftCoupon={setDraftCoupon}
              />
            </section>
          )}
        </div>
      </div>

      <footer className="border-t border-[#E3EEEE] bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          data-testid="show-results"
          className="flex min-h-12 w-full items-center justify-center rounded-full bg-[#167C80] text-base font-semibold text-white hover:bg-[#126568]"
          onClick={applyAndShow}
        >
          Show Results
        </button>
      </footer>
    </div>
  );
}
