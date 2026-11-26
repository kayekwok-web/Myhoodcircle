"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { DELETE_CONFIRMATION } from "@/lib/account-delete";
import { useFavourites } from "@/store/favourites";
import { useHides } from "@/store/hides";

export function DeleteAccountSection({ onDeleted }: { onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirmed = typed.trim() === DELETE_CONFIRMATION;

  function onOpenChange(next: boolean) {
    if (busy) return;
    setOpen(next);
    if (!next) {
      setTyped("");
      setError(null);
    }
  }

  async function onDelete() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ confirm: typed.trim() }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error ?? "Could not delete your account.");
        return;
      }
      useFavourites.setState({ keys: [] });
      void useHides.getState().load();
      setOpen(false);
      onDeleted();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="Delete account"
      className="space-y-3 rounded-2xl border border-red-200 bg-white p-4"
    >
      <div>
        <h2 className="font-semibold text-red-700">Delete account</h2>
        <p className="text-xs text-[#5A6A6B]">
          Permanently removes your account and everything you published.
        </p>
      </div>
      <Button
        type="button"
        variant="outline"
        className="h-11 border-red-300 text-red-700 hover:bg-red-50"
        onClick={() => setOpen(true)}
      >
        Delete account…
      </Button>

      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete your account?</DialogTitle>
            <DialogDescription>
              This can&rsquo;t be undone. We will delete your profile and photo,
              your hidden list and your drafts. Your published activities and
              coupons are deleted too, not kept under an anonymous name, and any
              coupon linked to one of your activities goes with it. Other
              people&rsquo;s coupons that were linked to your activities stay but
              become unlinked.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="delete-confirm">
              Type {DELETE_CONFIRMATION} to confirm
            </Label>
            <Input
              id="delete-confirm"
              value={typed}
              autoComplete="off"
              onChange={(e) => setTyped(e.target.value)}
              className="h-11 rounded-xl"
            />
          </div>
          {error && (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="outline"
              className="h-11"
              disabled={busy}
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="h-11 bg-red-600 text-white hover:bg-red-700"
              disabled={!confirmed || busy}
              onClick={() => void onDelete()}
            >
              {busy ? "Deleting…" : "Delete everything"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
