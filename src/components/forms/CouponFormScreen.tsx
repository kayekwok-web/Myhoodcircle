"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { LinkedItemSelect } from "@/components/forms/LinkedItemSelect";
import { AppShell } from "@/components/layout/AppShell";
import { PostingAsSelect } from "@/components/organiser/PostingAsSelect";
import { Button } from "@/components/ui/button";
import { EnglishDateInput } from "@/components/ui/english-date-time";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EMPTY_COUPON_FORM, type CouponFormData } from "@/lib/activity-form";
import { RECURRING_END_MAX } from "@/lib/activity-spec";
import { couponPath } from "@/lib/data";
import type { OrganiserProfile } from "@/lib/organiser-types";
import type { Coupon } from "@/lib/types";

type Me = { email: string; displayName: string };
type ActivityOption = { id: string; name: string; organisationName: string };

const card =
  "space-y-5 rounded-2xl border border-[#D7E4E5] bg-white/90 p-4 shadow-[0_8px_24px_rgba(22,124,128,0.06)] sm:p-5";

/** Create, edit, save-as-draft and publish for coupons. The server re-validates. */
export function CouponFormScreen({
  mode,
  couponId,
  copyId,
}: {
  mode: "create" | "edit";
  couponId?: string;
  /** "Copy": prefill a new coupon from one of the signed-in user's coupons. Content only. */
  copyId?: string;
}) {
  const router = useRouter();
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [form, setForm] = useState<CouponFormData>(EMPTY_COUPON_FORM);
  const [isDraft, setIsDraft] = useState(true);
  const [savedId, setSavedId] = useState<string | null>(couponId ?? null);
  const [loading, setLoading] = useState(mode === "edit" || Boolean(copyId));
  const [profiles, setProfiles] = useState<OrganiserProfile[] | null>(null);
  const [profileId, setProfileId] = useState("");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activityOptions, setActivityOptions] = useState<ActivityOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [busy, setBusy] = useState<null | "draft" | "publish">(null);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof CouponFormData>(key: K, value: CouponFormData[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  useEffect(() => {
    void fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data: { user: Me | null }) => setMe(data.user))
      .catch(() => setMe(null));
  }, []);

  useEffect(() => {
    if (mode !== "create" || !me) return;
    void fetch("/api/organiser-profiles", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { profiles?: OrganiserProfile[] }) => setProfiles(data.profiles ?? []))
      .catch(() => setProfiles([]));
  }, [mode, me]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      let current: ActivityOption | null = null;
      const sourceId = mode === "edit" ? couponId : copyId;
      if (sourceId) {
        try {
          const res = await fetch(`/api/coupons/${encodeURIComponent(sourceId)}`);
          const data = (await res.json()) as {
            coupon?: Coupon;
            activity?: ActivityOption | null;
            error?: string;
          };
          if (cancelled) return;
          if (!res.ok || !data.coupon) {
            setLoadError(data.error ?? "Could not load that coupon.");
            setLoading(false);
            return;
          }
          const c = data.coupon;
          setForm({
            title: c.title,
            offer: c.offer,
            otherTerms: c.otherTerms ?? "",
            validUntil: c.validUntil ?? "",
            activityId: mode === "edit" ? c.activityId ?? "" : "",
          });
          if (mode === "edit") {
            setIsDraft(Boolean(c.draft));
            current = data.activity ?? null;
          }
        } catch {
          if (!cancelled) setLoadError("Could not reach the server.");
          setLoading(false);
          return;
        }
        setLoading(false);
      }
      try {
        const res = await fetch("/api/link-options");
        const data = (await res.json()) as { activities?: ActivityOption[] };
        if (cancelled) return;
        const list = data.activities ?? [];
        setActivityOptions(
          current && !list.some((a) => a.id === current.id) ? [current, ...list] : list,
        );
      } catch {
        if (!cancelled) setActivityOptions(current ? [current] : []);
      } finally {
        if (!cancelled) setOptionsLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [mode, couponId, copyId]);

  async function submit(kind: "draft" | "publish") {
    setError(null);
    const draft = kind === "draft";
    if (!draft && (!form.title.trim() || !form.offer.trim())) {
      return setError("Add a coupon title and the offer.");
    }
    if (!draft && !form.validUntil.trim()) {
      return setError("Add an expiry date.");
    }
    if (form.validUntil && form.validUntil > RECURRING_END_MAX) {
      return setError("The expiry date cannot be after 31 Dec 2027.");
    }
    setBusy(kind);
    try {
      const res = await fetch(savedId ? `/api/coupons/${encodeURIComponent(savedId)}` : "/api/coupons", {
        method: savedId ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: form.title,
          offer: form.offer,
          otherTerms: form.otherTerms,
          validUntil: form.validUntil || undefined,
          activityId: form.activityId || undefined,
          organiserProfileId: !savedId && profileId ? profileId : undefined,
          draft,
        }),
      });
      const data = (await res.json()) as { coupon?: Coupon; error?: string };
      if (!res.ok || !data.coupon) {
        setError(data.error ?? "Could not save the coupon.");
        return;
      }
      setSavedId(data.coupon.id);
      router.push(draft ? "/account/schedule" : couponPath(data.coupon));
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(null);
    }
  }

  if (me === undefined || loading) {
    return (
      <AppShell>
        <p className="text-sm text-[#5A6A6B]">Loading…</p>
      </AppShell>
    );
  }

  if (!me) {
    return (
      <AppShell>
        <div className={`mx-auto max-w-lg ${card}`}>
          <p className="text-sm font-medium text-[#F28C5B]">Coupons</p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Sign in to continue
          </h1>
          <p className="text-sm text-[#5A6A6B]">
            Create a free MHC account to post and edit coupons.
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

  if (loadError) {
    return (
      <AppShell>
        <div className={`mx-auto max-w-lg ${card}`}>
          <p className="text-sm text-red-600" role="alert">
            {loadError}
          </p>
          <Link
            href="/account/schedule"
            className="inline-flex h-10 items-center rounded-lg border px-4 text-sm font-semibold text-[#167C80]"
          >
            Back to My schedule
          </Link>
        </div>
      </AppShell>
    );
  }

  const heading =
    mode === "edit"
      ? isDraft
        ? "Edit draft coupon"
        : "Edit coupon"
      : copyId
        ? "Copy a coupon"
        : "Post a coupon";

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="space-y-2">
          <p className="text-sm font-medium text-[#F28C5B]">Coupons</p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            {heading}
          </h1>
          <p className="text-sm text-[#5A6A6B]">
            Offer something to neighbours. Optionally link it to one activity.
          </p>
        </header>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void submit("publish");
          }}
          className={card}
        >
          {mode === "create" && profiles && (
            <PostingAsSelect
              profiles={profiles}
              selectedId={profileId || profiles.find((p) => p.isDefault)?.id || ""}
              onSelect={(id) => {
                const picked = profiles.find((p) => p.id === id);
                setProfileId(picked?.isDefault ? "" : id);
              }}
              onCreated={(profile) => {
                setProfiles((list) => [...(list ?? []), profile]);
                setProfileId(profile.id);
              }}
            />
          )}
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-3">
              <Label htmlFor="coupon-title">Coupon title</Label>
              <span className="text-xs text-[#6B7C7D]">{form.title.length}/50</span>
            </div>
            <Input
              id="coupon-title"
              maxLength={50}
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              className="h-11 rounded-xl"
              placeholder="e.g. Free drinks, Mingos"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-3">
              <Label htmlFor="coupon-offer">Terms</Label>
              <span className="text-xs text-[#6B7C7D]">{form.offer.length}/100</span>
            </div>
            <Input
              id="coupon-offer"
              maxLength={100}
              value={form.offer}
              onChange={(e) => set("offer", e.target.value)}
              className="h-11 rounded-xl"
              placeholder="e.g. If you order a main at lunch, you get a free drink."
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-3">
              <Label htmlFor="coupon-other-terms">Other terms (optional)</Label>
              <span className="text-xs text-[#6B7C7D]">{form.otherTerms.length}/2000</span>
            </div>
            <textarea
              id="coupon-other-terms"
              maxLength={2000}
              rows={6}
              value={form.otherTerms}
              onChange={(e) => set("otherTerms", e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-base"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="coupon-until">Valid until</Label>
            <EnglishDateInput
              id="coupon-until"
              aria-label="Expiry date"
              max={RECURRING_END_MAX}
              value={form.validUntil}
              onChange={(v) => set("validUntil", v)}
            />
          </div>

          <LinkedItemSelect
            id="coupon-activity"
            label="Coupon for an activity (optional)"
            hint="One coupon, one activity. Shown on the activity page."
            noneLabel="No activity"
            emptyText="Every activity already has a coupon."
            options={activityOptions.map((a) => ({
              id: a.id,
              label: `${a.name} · ${a.organisationName}`,
            }))}
            value={form.activityId}
            loading={optionsLoading}
            onChange={(v) => set("activityId", v)}
          />

          {error && (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              disabled={busy !== null}
              className="bg-[#167C80] hover:bg-[#126568]"
            >
              {busy === "publish"
                ? "Saving…"
                : isDraft
                  ? "Publish coupon"
                  : mode === "edit"
                    ? "Save changes"
                    : "Post coupon"}
            </Button>
            {isDraft && (
              <Button
                type="button"
                variant="outline"
                disabled={busy !== null}
                onClick={() => void submit("draft")}
              >
                {busy === "draft" ? "Saving…" : "Save draft"}
              </Button>
            )}
            <Link
              href={mode === "edit" ? "/account/schedule" : "/coupons"}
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
