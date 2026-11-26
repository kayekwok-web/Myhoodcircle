"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { RepeatFields } from "@/components/activity/RepeatFields";
import type { RepeatOption } from "@/lib/recurrence";
import { AppShell } from "@/components/layout/AppShell";
import type { DraftPin } from "@/components/map/PinEditorMap";
import { LinkedItemSelect } from "@/components/forms/LinkedItemSelect";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { activityPath } from "@/lib/data";
import type { Activity } from "@/lib/types";
import { cn } from "@/lib/utils";

const PinEditorMap = dynamic(
  () =>
    import("@/components/map/PinEditorMap").then((m) => m.PinEditorMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-72 items-center justify-center rounded-2xl border border-[#E3EEEE] bg-[#F0F7F7] text-sm text-[#5A6A6B]">
        Loading map…
      </div>
    ),
  },
);

type Me = {
  email: string;
  displayName: string;
};

type PosterIdentityKind = "personal" | "home_business" | "company";

const identityOptions: {
  id: PosterIdentityKind;
  title: string;
  detail: string;
}[] = [
  {
    id: "personal",
    title: "Personal name",
    detail: "Post under your MHC display name.",
  },
  {
    id: "home_business",
    title: "Home-based / small business",
    detail: "Use a business name for a home or small local trade.",
  },
  {
    id: "company",
    title: "Larger company",
    detail: "Post under a company or organisation name.",
  },
];

export default function CreateActivityPage() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [step, setStep] = useState<"details" | "map">("details");
  const [name, setName] = useState("");
  const [posterIdentity, setPosterIdentity] =
    useState<PosterIdentityKind>("personal");
  const [businessName, setBusinessName] = useState("");
  const [keywords, setKeywords] = useState("");
  const [suitableForText, setSuitableForText] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [repeat, setRepeat] = useState<RepeatOption>("none");
  const [repeatUntil, setRepeatUntil] = useState("");
  const [couponId, setCouponId] = useState("");
  const [couponOptions, setCouponOptions] = useState<
    { id: string; title: string; merchantName: string }[]
  >([]);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [pins, setPins] = useState<DraftPin[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data: { user: Me | null }) => setMe(data.user))
      .catch(() => setMe(null));
  }, []);

  useEffect(() => {
    void fetch("/api/link-options")
      .then((r) => r.json())
      .then((data: { coupons?: typeof couponOptions }) =>
        setCouponOptions(data.coupons ?? []),
      )
      .catch(() => setCouponOptions([]))
      .finally(() => setOptionsLoading(false));
  }, []);

  const posterLabel = useMemo(() => {
    if (posterIdentity === "personal") {
      return me?.displayName?.trim() || me?.email?.split("@")[0] || "You";
    }
    return businessName.trim();
  }, [posterIdentity, businessName, me]);

  function onDetailsContinue(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Enter an activity name to continue.");
      return;
    }
    if (posterIdentity !== "personal" && !businessName.trim()) {
      setError("Enter the business name you want to post under.");
      return;
    }
    setStep("map");
  }

  async function onPublish(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (pins.length === 0) {
      setError("Add at least one map pin before publishing.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name,
          posterIdentity,
          businessName:
            posterIdentity === "personal" ? undefined : businessName.trim(),
          keywords: keywords
            .split(",")
            .map((k) => k.trim())
            .filter(Boolean),
          suitableForText: suitableForText || undefined,
          startsAt: startsAt ? new Date(startsAt).toISOString() : null,
          endsAt: endsAt ? new Date(endsAt).toISOString() : null,
          repeat,
          repeatUntil: repeatUntil || undefined,
          couponId: couponId || undefined,
          pins: pins.map((p) => ({
            label: p.label,
            description: p.description,
            lat: p.lat,
            lng: p.lng,
          })),
        }),
      });
      const data = (await res.json()) as {
        activity?: Activity;
        error?: string;
      };
      if (!res.ok || !data.activity) {
        setError(data.error ?? "Could not create activity.");
        return;
      }
      router.push(activityPath(data.activity));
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
        <div className="mx-auto max-w-lg space-y-4 rounded-2xl border border-[#D7E4E5] bg-white/90 p-5 shadow-[0_8px_24px_rgba(22,124,128,0.06)]">
          <p className="text-sm font-medium text-[#F28C5B]">Activities</p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Sign in to create
          </h1>
          <p className="text-sm text-[#5A6A6B]">
            Create a free MHC account to post activities and drop map pins.
          </p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/account"
              className="inline-flex h-10 items-center rounded-lg bg-[#167C80] px-4 text-sm font-semibold text-white hover:bg-[#126568]"
            >
              Go to Account
            </Link>
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="space-y-2">
          <p className="text-sm font-medium text-[#F28C5B]">Activities</p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Create an activity
          </h1>
          <p className="text-sm text-[#5A6A6B]">
            {step === "details"
              ? "Choose how you appear, add the basics, then continue to map pins."
              : "Drop as many pins as you need — car parks, entrances, trail trees, landmarks."}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm font-semibold text-[#167C80]">
              Step{" "}
              {step === "details" ? "1 of 2 — Details" : "2 of 2 — Map pins"}
            </p>
          </div>
        </header>

        {step === "details" ? (
          <form
            onSubmit={onDetailsContinue}
            className="space-y-5 rounded-2xl border border-[#D7E4E5] bg-white/90 p-4 shadow-[0_8px_24px_rgba(22,124,128,0.06)] sm:p-5"
          >
            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold text-[#14383A]">
                Post as
              </legend>
              <div className="grid gap-2">
                {identityOptions.map((option) => (
                  <label
                    key={option.id}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-2xl border p-3 text-sm transition",
                      posterIdentity === option.id
                        ? "border-[#167C80] bg-[#E8F4F4]"
                        : "border-[#E3EEEE] bg-white hover:border-[#167C80]/40",
                    )}
                  >
                    <input
                      type="radio"
                      name="poster-identity"
                      className="mt-1 size-4 accent-[#167C80]"
                      checked={posterIdentity === option.id}
                      onChange={() => setPosterIdentity(option.id)}
                    />
                    <span>
                      <strong className="text-[#14383A]">{option.title}</strong>
                      <br />
                      <span className="text-[#5A6A6B]">{option.detail}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {posterIdentity === "personal" ? (
              <p className="rounded-xl bg-[#F0F7F7] px-3 py-2 text-sm text-[#4A5C5D]">
                Appears as <strong>{posterLabel}</strong>
              </p>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="business-name">
                  {posterIdentity === "company"
                    ? "Company name"
                    : "Business name"}
                </Label>
                <Input
                  id="business-name"
                  required
                  value={businessName}
                  onChange={(e) => setBusinessName(e.target.value)}
                  className="h-11 rounded-xl"
                  placeholder={
                    posterIdentity === "company"
                      ? "e.g. Norfolk Events Ltd"
                      : "e.g. Willow Bakery"
                  }
                />
              </div>
            )}

            <div className="space-y-2">
              <Label htmlFor="activity-name">Activity name</Label>
              <Input
                id="activity-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="h-11 rounded-xl"
                placeholder="e.g. Community Tree Trail"
                autoFocus
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="starts">Starts (optional)</Label>
                <Input
                  id="starts"
                  type="datetime-local"
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  className="h-11 rounded-xl"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ends">Ends (optional)</Label>
                <Input
                  id="ends"
                  type="datetime-local"
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                  className="h-11 rounded-xl"
                />
              </div>
            </div>

            <RepeatFields
              repeat={repeat}
              repeatUntil={repeatUntil}
              onRepeatChange={setRepeat}
              onRepeatUntilChange={setRepeatUntil}
            />

            <div className="space-y-2">
              <Label htmlFor="keywords">Highlights (comma-separated)</Label>
              <Input
                id="keywords"
                value={keywords}
                onChange={(e) => setKeywords(e.target.value)}
                className="h-11 rounded-xl"
                placeholder="Trees, Walking, Family"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="suitable">Suitable for (optional)</Label>
              <Input
                id="suitable"
                value={suitableForText}
                onChange={(e) => setSuitableForText(e.target.value)}
                className="h-11 rounded-xl"
                placeholder="Families, pushchairs welcome"
              />
            </div>

            <LinkedItemSelect
              id="activity-coupon"
              label="Attach a coupon (optional)"
              hint="One activity, one coupon. Shown on the activity page."
              noneLabel="No coupon"
              emptyText="You have no free coupons yet. Post a coupon first, then attach it here."
              options={couponOptions.map((c) => ({
                id: c.id,
                label: `${c.title} · ${c.merchantName}`,
              }))}
              value={couponId}
              loading={optionsLoading}
              onChange={setCouponId}
            />

            {error && (
              <p className="text-sm text-red-600" role="alert">
                {error}
              </p>
            )}

            <Button type="submit" className="bg-[#167C80] hover:bg-[#126568]">
              Continue to map pins
            </Button>
          </form>
        ) : (
          <form
            onSubmit={(e) => void onPublish(e)}
            className="space-y-4 rounded-2xl border border-[#D7E4E5] bg-white/90 p-4 shadow-[0_8px_24px_rgba(22,124,128,0.06)] sm:p-5"
          >
            <p className="rounded-xl bg-[#E8F4F4] px-3 py-2 text-sm text-[#14383A]">
              <strong>{name.trim()}</strong>
              {posterLabel ? ` · ${posterLabel}` : ""}
              {couponId
                ? ` · Coupon: ${couponOptions.find((c) => c.id === couponId)?.title ?? ""}`
                : ""}
            </p>

            <section className="space-y-2">
              <h2 className="text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
                Map pins
              </h2>
              <PinEditorMap pins={pins} onChange={setPins} />
            </section>

            {error && (
              <p className="text-sm text-red-600" role="alert">
                {error}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setError(null);
                  setStep("details");
                }}
              >
                Back to details
              </Button>
              <Button
                type="submit"
                disabled={busy}
                className="bg-[#167C80] hover:bg-[#126568]"
              >
                {busy ? "Publishing…" : "Publish activity"}
              </Button>
            </div>
            {pins.length === 0 && (
              <p className="text-sm text-[#5A6A6B]">
                Tap the map to add at least one pin, then publish.
              </p>
            )}
          </form>
        )}
      </div>
    </AppShell>
  );
}
