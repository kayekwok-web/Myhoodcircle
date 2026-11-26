"use client";

import type { HideKind } from "@/lib/hides";
import { useHides } from "@/store/hides";

const KIND_LABEL: Record<HideKind, string> = {
  activity: "Activity",
  coupon: "Coupon",
  activity_org: "All activities from",
  coupon_org: "All coupons from",
};

/** The signed-in user's hidden items, each with Undo. */
export function HiddenList() {
  const loaded = useHides((s) => s.loaded);
  const entries = useHides((s) => s.entries);
  const undo = useHides((s) => s.undo);

  if (!loaded) return <p className="text-sm text-[#5A6A6B]">Loading…</p>;
  if (entries.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-[#C9DADB] px-4 py-6 text-center text-sm text-[#5A6A6B]">
        Nothing hidden.
      </p>
    );
  }
  return (
    <ul className="space-y-2">
      {entries.map((e) => (
        <li
          key={`${e.kind}:${e.targetId}`}
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#E3EEEE] bg-white p-3"
        >
          <span className="min-w-0 text-sm text-[#14383A]">
            <span className="block text-xs text-[#5A6A6B]">{KIND_LABEL[e.kind]}</span>
            <span className="block truncate font-medium">{e.label}</span>
          </span>
          <button
            type="button"
            onClick={() => void undo(e.kind, e.targetId)}
            className="min-h-10 shrink-0 rounded-lg border border-[#167C80] px-3 text-sm font-semibold text-[#167C80] hover:bg-[#E8F4F4]"
          >
            Undo
          </button>
        </li>
      ))}
    </ul>
  );
}
