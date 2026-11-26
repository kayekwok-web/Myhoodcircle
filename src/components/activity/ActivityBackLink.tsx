"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

/** Large labelled back control — prefers browser history so filters/scroll stay intact. */
export function ActivityBackLink({
  label = "Back to Activity list",
  fallbackHref = "/",
}: {
  label?: string;
  fallbackHref?: string;
}) {
  const router = useRouter();

  return (
    <button
      type="button"
      className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#D7E4E5] bg-white px-4 text-sm font-semibold text-[#167C80] hover:bg-[#E8F4F4]"
      onClick={() => {
        if (window.history.length > 1) router.back();
        else router.push(fallbackHref);
      }}
    >
      <ArrowLeft className="size-4" />
      {label}
    </button>
  );
}
