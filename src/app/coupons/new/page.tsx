"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LinkedItemSelect } from "@/components/forms/LinkedItemSelect";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { couponPath } from "@/lib/data";
import type { Coupon } from "@/lib/types";

type Me = { email: string; displayName: string };
type ActivityOption = { id: string; name: string; organisationName: string };

const card =
  "space-y-5 rounded-2xl border border-[#D7E4E5] bg-white/90 p-4 shadow-[0_8px_24px_rgba(22,124,128,0.06)] sm:p-5";

export default function CreateCouponPage() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [title, setTitle] = useState("");
  const [merchantName, setMerchantName] = useState("");
  const [offer, setOffer] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [activityId, setActivityId] = useState("");
  const [activityOptions, setActivityOptions] = useState<ActivityOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data: { user: Me | null }) => setMe(data.user))
      .catch(() => setMe(null));
    void fetch("/api/link-options")
      .then((r) => r.json())
      .then((data: { activities?: ActivityOption[] }) =>
        setActivityOptions(data.activities ?? []),
      )
      .catch(() => setActivityOptions([]))
      .finally(() => setOptionsLoading(false));
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/coupons", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title,
          merchantName: merchantName.trim() || undefined,
          offer,
          validUntil: validUntil || undefined,
          activityId: activityId || undefined,
        }),
      });
      const data = (await res.json()) as { coupon?: Coupon; error?: string };
      if (!res.ok || !data.coupon) {
        setError(data.error ?? "Could not create coupon.");
        return;
      }
      router.push(couponPath(data.coupon));
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  if (me === undefined) {
    return (
      <AppShell>
        <p className="text-sm text-[#5A6A6B]">Checking account…</p>
      </AppShell>
    );
  }

  if (!me) {
    return (
      <AppShell>
        <div className={`mx-auto max-w-lg ${card}`}>
          <p className="text-sm font-medium text-[#F28C5B]">Coupons</p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Sign in to post
          </h1>
          <p className="text-sm text-[#5A6A6B]">
            Create a free MHC account to post a coupon.
          </p>
          <Link
            href="/account"
            className="inline-flex h-10 items-center rounded-lg bg-[#167C80] px-4 text-sm font-semibold text-white hover:bg-[#126568]"
          >
            Go to Account
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="space-y-2">
          <p className="text-sm font-medium text-[#F28C5B]">Coupons</p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Post a coupon
          </h1>
          <p className="text-sm text-[#5A6A6B]">
            Offer something to neighbours. Optionally link it to one activity.
          </p>
        </header>

        <form onSubmit={(e) => void onSubmit(e)} className={card}>
          <div className="space-y-2">
            <Label htmlFor="coupon-title">Coupon title</Label>
            <Input
              id="coupon-title"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-11 rounded-xl"
              placeholder="e.g. Hot chocolate for £1"
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="coupon-merchant">Merchant name</Label>
            <Input
              id="coupon-merchant"
              maxLength={120}
              value={merchantName}
              onChange={(e) => setMerchantName(e.target.value)}
              className="h-11 rounded-xl"
              placeholder={me.displayName.trim() || "Your business name"}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="coupon-offer">The offer</Label>
            <Input
              id="coupon-offer"
              required
              maxLength={300}
              value={offer}
              onChange={(e) => setOffer(e.target.value)}
              className="h-11 rounded-xl"
              placeholder="e.g. Any size hot chocolate for £1 with MHC coupon"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="coupon-until">Valid until (optional)</Label>
            <Input
              id="coupon-until"
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className="h-11 rounded-xl"
            />
          </div>

          <LinkedItemSelect
            id="coupon-activity"
            label="Link to an activity (optional)"
            hint="One coupon, one activity. Shown on the activity page."
            noneLabel="No activity"
            emptyText="Every activity already has a coupon."
            options={activityOptions.map((a) => ({
              id: a.id,
              label: `${a.name} · ${a.organisationName}`,
            }))}
            value={activityId}
            loading={optionsLoading}
            onChange={setActivityId}
          />

          {error && (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              disabled={busy}
              className="bg-[#167C80] hover:bg-[#126568]"
            >
              {busy ? "Posting…" : "Post coupon"}
            </Button>
            <Link
              href="/coupons"
              className="inline-flex h-8 items-center rounded-lg border px-3 text-sm font-medium text-[#167C80] hover:bg-[#E8F4F4]"
            >
              Cancel
            </Link>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
