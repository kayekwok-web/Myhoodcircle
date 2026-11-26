"use client";

import { EyeOff } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { HideKind } from "@/lib/hides";
import { useHides } from "@/store/hides";

const NOUN = {
  activity: { one: "activity", many: "activities" },
  coupon: { one: "coupon", many: "coupons" },
} as const;

const optionClass =
  "flex min-h-11 w-full items-center rounded-lg border border-[#D7E4E5] px-3 text-left text-sm font-medium text-[#14383A] hover:bg-[#F0F7F7] disabled:opacity-60";

export function HideButton({
  kind,
  itemId,
  organiserId,
  organiserName,
}: {
  kind: "activity" | "coupon";
  itemId: string;
  organiserId: string;
  organiserName: string;
}) {
  const noun = NOUN[kind];
  const orgKind: HideKind = kind === "activity" ? "activity_org" : "coupon_org";
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const signedIn = useHides((s) => s.signedIn);
  const itemHidden = useHides((s) =>
    s.entries.some((e) => e.kind === kind && e.targetId === itemId),
  );
  const orgHidden = useHides((s) =>
    s.entries.some((e) => e.kind === orgKind && e.targetId === organiserId),
  );
  const hide = useHides((s) => s.hide);
  const undo = useHides((s) => s.undo);

  async function run(action: () => Promise<string | void | null>) {
    setBusy(true);
    setError(null);
    const failure = await action();
    setBusy(false);
    if (failure) setError(failure);
    else setOpen(false);
  }

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="icon"
        data-testid="hide-button"
        aria-label={`Hide options for this ${noun.one}`}
        title="Hide"
        onClick={() => {
          setError(null);
          setOpen(true);
        }}
        className="size-10 border-[#D7E4E5]"
      >
        <EyeOff />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Hide</DialogTitle>
            <DialogDescription>
              {signedIn
                ? "Hidden items vanish from your lists. Undo any time from Hidden in Account."
                : "Sign in to hide things."}
            </DialogDescription>
          </DialogHeader>

          {signedIn ? (
            <div className="grid gap-2">
              <button
                type="button"
                disabled={busy}
                className={optionClass}
                onClick={() =>
                  void run(() =>
                    itemHidden
                      ? undo(kind, itemId).then(() => null)
                      : hide(kind, itemId, `${cap(noun.one)} hidden.`),
                  )
                }
              >
                {itemHidden
                  ? `Show this ${noun.one} again`
                  : `Hide this ${noun.one}`}
              </button>
              <button
                type="button"
                disabled={busy}
                className={optionClass}
                onClick={() =>
                  void run(() =>
                    orgHidden
                      ? undo(orgKind, organiserId).then(() => null)
                      : hide(
                          orgKind,
                          itemId,
                          `All ${noun.many} from ${organiserName} hidden.`,
                        ),
                  )
                }
              >
                {orgHidden
                  ? `Show all ${noun.many} from ${organiserName} again`
                  : `Hide all ${noun.many} from ${organiserName}`}
              </button>
              {error && (
                <p className="text-sm text-red-700" role="alert">
                  {error}
                </p>
              )}
            </div>
          ) : (
            <Link
              href="/account"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#167C80] px-4 text-sm font-semibold text-white hover:bg-[#126568]"
            >
              Sign in to hide
            </Link>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
