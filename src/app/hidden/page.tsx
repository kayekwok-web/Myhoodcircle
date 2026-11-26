"use client";

import Link from "next/link";
import { AppShell } from "@/components/layout/AppShell";
import type { HideKind } from "@/lib/hides";
import { useHides } from "@/store/hides";

const KIND_LABEL: Record<HideKind, string> = {
  activity: "Activity",
  coupon: "Coupon",
  activity_org: "All activities from",
  coupon_org: "All coupons from",
};

export default function HiddenPage() {
  const loaded = useHides((s) => s.loaded);
  const signedIn = useHides((s) => s.signedIn);
  const entries = useHides((s) => s.entries);
  const undo = useHides((s) => s.undo);

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="space-y-2">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Hidden
          </h1>
          <p className="text-xs text-[#5A6A6B]">
            Things you&rsquo;ve hidden. Only you can see this list.
          </p>
        </header>

        {!loaded ? (
          <p className="text-sm text-[#5A6A6B]">Loading…</p>
        ) : !signedIn ? (
          <div className="space-y-3 rounded-2xl border border-[#D7E4E5] bg-white/90 p-4">
            <p className="text-sm text-[#5A6A6B]">
              Sign in to hide things and see them here.
            </p>
            <Link
              href="/account"
              className="inline-flex min-h-11 items-center rounded-lg bg-[#167C80] px-4 text-sm font-semibold text-white hover:bg-[#126568]"
            >
              Go to Account
            </Link>
          </div>
        ) : entries.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-[#C9DADB] px-4 py-10 text-center text-sm text-[#5A6A6B]">
            Nothing hidden.
          </p>
        ) : (
          <ul className="space-y-2">
            {entries.map((e) => (
              <li
                key={`${e.kind}:${e.targetId}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-[#E3EEEE] bg-white p-3"
              >
                <span className="min-w-0 text-sm text-[#14383A]">
                  <span className="block text-xs text-[#5A6A6B]">
                    {KIND_LABEL[e.kind]}
                  </span>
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
        )}
      </div>
    </AppShell>
  );
}
