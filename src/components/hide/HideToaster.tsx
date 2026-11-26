"use client";

import { useEffect } from "react";
import { useHides } from "@/store/hides";

export function HideToaster() {
  const load = useHides((s) => s.load);
  const toast = useHides((s) => s.toast);
  const dismiss = useHides((s) => s.dismissToast);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(dismiss, 6000);
    return () => window.clearTimeout(t);
  }, [toast, dismiss]);

  if (!toast) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-4 bottom-4 z-[60] mx-auto flex max-w-md items-center justify-between gap-3 rounded-xl bg-[#14383A] px-4 py-2 text-sm text-white shadow-lg"
    >
      <span>{toast.message}</span>
      {toast.onUndo && (
        <button
          type="button"
          onClick={toast.onUndo}
          className="min-h-10 shrink-0 rounded-lg px-3 font-semibold text-[#9FE0E2] hover:bg-white/10"
        >
          Undo
        </button>
      )}
    </div>
  );
}
