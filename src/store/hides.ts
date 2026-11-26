"use client";

import { useMemo } from "react";
import { create } from "zustand";
import { hideKey, type HideEntry, type HideKind } from "@/lib/hides";

export interface HideToast {
  id: number;
  message: string;
  onUndo?: () => void;
}

interface HidesState {
  loaded: boolean;
  signedIn: boolean;
  entries: HideEntry[];
  toast: HideToast | null;
  load: () => Promise<void>;
  hide: (kind: HideKind, itemId: string, message: string) => Promise<string | null>;
  undo: (kind: HideKind, targetId: string) => Promise<void>;
  dismissToast: () => void;
}

let toastId = 0;

export const useHides = create<HidesState>()((set, get) => ({
  loaded: false,
  signedIn: false,
  entries: [],
  toast: null,

  async load() {
    try {
      const res = await fetch("/api/hides", { cache: "no-store" });
      const data = (await res.json()) as {
        signedIn?: boolean;
        hides?: HideEntry[];
      };
      set({
        loaded: true,
        signedIn: Boolean(data.signedIn),
        entries: data.hides ?? [],
      });
    } catch {
      set({ loaded: true });
    }
  },

  async hide(kind, itemId, message) {
    try {
      const res = await fetch("/api/hides", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, itemId }),
      });
      const data = (await res.json()) as { hide?: HideEntry; error?: string };
      if (!res.ok || !data.hide) {
        return data.error ?? "Could not hide that.";
      }
      const hide = data.hide;
      set((s) => ({
        entries: [
          hide,
          ...s.entries.filter(
            (e) => hideKey(e.kind, e.targetId) !== hideKey(hide.kind, hide.targetId),
          ),
        ],
        toast: {
          id: ++toastId,
          message,
          onUndo: () => void get().undo(hide.kind, hide.targetId),
        },
      }));
      return null;
    } catch {
      return "Could not reach the server.";
    }
  },

  async undo(kind, targetId) {
    const key = hideKey(kind, targetId);
    const before = get().entries;
    set({
      entries: before.filter((e) => hideKey(e.kind, e.targetId) !== key),
      toast: null,
    });
    try {
      const res = await fetch("/api/hides", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ kind, targetId }),
      });
      if (!res.ok) set({ entries: before });
    } catch {
      set({ entries: before });
    }
  },

  dismissToast: () => set({ toast: null }),
}));

export function useHiddenKeys(): ReadonlySet<string> {
  const entries = useHides((s) => s.entries);
  return useMemo(
    () => new Set(entries.map((e) => hideKey(e.kind, e.targetId))),
    [entries],
  );
}
