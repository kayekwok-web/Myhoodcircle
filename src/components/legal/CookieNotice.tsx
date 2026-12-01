"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const STORAGE_KEY = "mhc-cookie-notice";

/** Essential-cookie notice. There is nothing optional to accept or reject. */
export function CookieNotice() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (window.localStorage.getItem(STORAGE_KEY) !== "1") setOpen(true);
    } catch {
      setOpen(true);
    }
  }, []);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Cookies"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-[#D7E4E5] bg-white px-4 py-3 shadow-[0_-8px_24px_rgba(22,124,128,0.08)]"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-sm text-[#14383A]">
            We use essential cookies to keep you signed in. We do not use
            advertising or analytics cookies.{" "}
            <Link href="/cookies" className="font-semibold text-[#167C80] underline">
              Cookie notice
            </Link>
          </p>
          <p className="text-right text-[11px] font-normal leading-4 text-[#9AA8A9]">
            Man Kit Kwok
          </p>
        </div>
        <button
          type="button"
          className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-[#167C80] px-4 text-sm font-semibold text-white hover:bg-[#126568]"
          onClick={() => {
            try {
              window.localStorage.setItem(STORAGE_KEY, "1");
            } catch {
              /* storage unavailable */
            }
            setOpen(false);
          }}
        >
          OK
        </button>
      </div>
    </div>
  );
}
