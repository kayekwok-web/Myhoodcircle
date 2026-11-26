"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { RepeatFields } from "@/components/activity/RepeatFields";
import { LinkedItemSelect } from "@/components/forms/LinkedItemSelect";
import { AppShell } from "@/components/layout/AppShell";
import type { DraftPin } from "@/components/map/PinEditorMap";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  activityFormToBody,
  EMPTY_ACTIVITY_FORM,
  isoToLocalInput,
  reuseTemplate,
  type ActivityFormData,
  type PosterIdentityKind,
} from "@/lib/activity-form";
import { safeHttpUrl } from "@/lib/links";
import { SEND_ACCESS_OPTIONS } from "@/lib/send-access";
import type { RepeatOption } from "@/lib/recurrence";
import { cn } from "@/lib/utils";

const PinEditorMap = dynamic(
  () => import("@/components/map/PinEditorMap").then((m) => m.PinEditorMap),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-72 items-center justify-center rounded-2xl border border-[#E3EEEE] bg-[#F0F7F7] text-sm text-[#5A6A6B]">
        Loading map…
      </div>
    ),
  },
);

type Me = { email: string; displayName: string };

const identityOptions: { id: PosterIdentityKind; title: string; detail: string }[] = [
  { id: "personal", title: "Personal name", detail: "Post under your MHC display name." },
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

const card =
  "space-y-5 rounded-2xl border border-[#D7E4E5] bg-white/90 p-4 shadow-[0_8px_24px_rgba(22,124,128,0.06)] sm:p-5";

function toPins(form: ActivityFormData): DraftPin[] {
  return form.pins.map((p) => ({
    id: crypto.randomUUID(),
    label: p.label,
    description: p.description,
    lat: p.lat,
    lng: p.lng,
  }));
}

/**
 * Create, edit, reuse-as-template, save-as-draft and publish for activities.
 * The server re-validates everything; checks here are only for quick feedback.
 */
export function ActivityFormScreen({
  mode,
  activityId,
  reuseId,
}: {
  mode: "create" | "edit";
  activityId?: string;
  reuseId?: string;
}) {
  const router = useRouter();
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [loading, setLoading] = useState(mode === "edit" || Boolean(reuseId));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [step, setStep] = useState<"details" | "map">("details");
  const [form, setForm] = useState<ActivityFormData>(EMPTY_ACTIVITY_FORM);
  const [pins, setPins] = useState<DraftPin[]>([]);
  const [published, setPublished] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(activityId ?? null);
  const [attachedCoupon, setAttachedCoupon] = useState<string | null>(null);
  const [couponOptions, setCouponOptions] = useState<
    { id: string; title: string; merchantName: string }[]
  >([]);
  const [optionsLoading, setOptionsLoading] = useState(mode === "create");
  const [busy, setBusy] = useState<null | "draft" | "publish" | "save">(null);
  const [error, setError] = useState<string | null>(null);

  const set = <K extends keyof ActivityFormData>(key: K, value: ActivityFormData[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  useEffect(() => {
    void fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data: { user: Me | null }) => setMe(data.user))
      .catch(() => setMe(null));
  }, []);

  useEffect(() => {
    if (mode !== "create") return;
    void fetch("/api/link-options")
      .then((r) => r.json())
      .then((data: { coupons?: typeof couponOptions }) =>
        setCouponOptions(data.coupons ?? []),
      )
      .catch(() => setCouponOptions([]))
      .finally(() => setOptionsLoading(false));
  }, [mode]);

  useEffect(() => {
    const sourceId = mode === "edit" ? activityId : reuseId;
    if (!sourceId) return;
    let cancelled = false;
    void fetch(`/api/activities/${encodeURIComponent(sourceId)}`)
      .then(async (res) => {
        const data = (await res.json()) as {
          form?: ActivityFormData;
          published?: boolean;
          coupon?: { title: string } | null;
          error?: string;
        };
        if (cancelled) return;
        if (!res.ok || !data.form) {
          setLoadError(data.error ?? "Could not load that activity.");
          return;
        }
        if (mode === "edit") {
          setForm(data.form);
          setPins(toPins(data.form));
          setPublished(Boolean(data.published));
          setAttachedCoupon(data.coupon?.title ?? null);
        } else {
          const reused = reuseTemplate(data.form);
          setForm(reused.form);
          setPins(toPins(reused.form));
          setNotice(
            reused.shifted
              ? "Copied from your earlier activity. Dates moved to the next matching day, so check them before you save."
              : "Copied from your earlier activity. Pick new dates before you save.",
          );
        }
      })
      .catch(() => !cancelled && setLoadError("Could not reach the server."))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [mode, activityId, reuseId]);

  const posterLabel = useMemo(() => {
    if (form.posterIdentity === "personal") {
      return me?.displayName?.trim() || me?.email?.split("@")[0] || "You";
    }
    return form.businessName.trim();
  }, [form.posterIdentity, form.businessName, me]);

  function checkLink(): string | null {
    if (form.sourceUrl.trim() && !safeHttpUrl(form.sourceUrl)) {
      return "The link must start with http:// or https://.";
    }
    return null;
  }

  function onDetailsContinue(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!form.name.trim()) return setError("Enter an activity name to continue.");
    if (form.posterIdentity !== "personal" && !form.businessName.trim()) {
      return setError("Enter the business name you want to post under.");
    }
    const linkProblem = checkLink();
    if (linkProblem) return setError(linkProblem);
    setStep("map");
  }

  function payload(draft: boolean) {
    return activityFormToBody(
      { ...form, pins },
      { draft, includeCoupon: mode === "create" && !savedId },
    );
  }

  async function submit(kind: "draft" | "publish" | "save") {
    setError(null);
    const draft = kind === "draft";
    if (!draft) {
      if (!form.name.trim()) return setError("Enter an activity name first.");
      if (pins.length === 0) return setError("Add at least one map pin before publishing.");
    }
    const linkProblem = checkLink();
    if (linkProblem) return setError(linkProblem);

    setBusy(kind);
    try {
      const target = savedId ? `/api/activities/${encodeURIComponent(savedId)}` : "/api/activities";
      const res = await fetch(target, {
        method: savedId ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload(draft)),
      });
      const data = (await res.json()) as { activity?: { id: string }; error?: string };
      if (!res.ok || !data.activity) {
        setError(data.error ?? "Could not save the activity.");
        return;
      }
      setSavedId(data.activity.id);
      router.push("/account/schedule");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(null);
    }
  }

  const isDraft = mode === "edit" ? !published : true;
  const heading =
    mode === "edit"
      ? published
        ? "Edit activity"
        : "Edit draft"
      : reuseId
        ? "Reuse an activity"
        : "Create an activity";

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
          <p className="text-sm font-medium text-[#F28C5B]">Activities</p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Sign in to continue
          </h1>
          <p className="text-sm text-[#5A6A6B]">
            Create a free MHC account to post and edit activities.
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

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-6">
        <header className="space-y-2">
          <p className="text-sm font-medium text-[#F28C5B]">Activities</p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            {heading}
          </h1>
          <p className="text-sm text-[#5A6A6B]">
            {step === "details"
              ? "Choose how you appear, add the basics, then continue to map pins."
              : "Drop as many pins as you need — car parks, entrances, trail trees, landmarks."}
          </p>
          <p className="text-sm font-semibold text-[#167C80]">
            Step {step === "details" ? "1 of 2 — Details" : "2 of 2 — Map pins"}
          </p>
          {notice && (
            <p className="rounded-xl bg-[#FFF4EC] px-3 py-2 text-sm text-[#14383A]" role="status">
              {notice}
            </p>
          )}
        </header>

        {step === "details" ? (
          <form onSubmit={onDetailsContinue} className={card}>
            <fieldset className="space-y-3">
              <legend className="text-sm font-semibold text-[#14383A]">Post as</legend>
              <div className="grid gap-2">
                {identityOptions.map((option) => (
                  <label
                    key={option.id}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-2xl border p-3 text-sm transition",
                      form.posterIdentity === option.id
                        ? "border-[#167C80] bg-[#E8F4F4]"
                        : "border-[#E3EEEE] bg-white hover:border-[#167C80]/40",
                    )}
                  >
                    <input
                      type="radio"
                      name="poster-identity"
                      className="mt-1 size-4 accent-[#167C80]"
                      checked={form.posterIdentity === option.id}
                      onChange={() => set("posterIdentity", option.id)}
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

            {form.posterIdentity === "personal" ? (
              <p className="rounded-xl bg-[#F0F7F7] px-3 py-2 text-sm text-[#4A5C5D]">
                Appears as <strong>{posterLabel}</strong>
              </p>
            ) : (
              <div className="space-y-2">
                <Label htmlFor="business-name">
                  {form.posterIdentity === "company" ? "Company name" : "Business name"}
                </Label>
                <Input
                  id="business-name"
                  value={form.businessName}
                  maxLength={120}
                  onChange={(e) => set("businessName", e.target.value)}
                  className="h-11 rounded-xl"
                  placeholder={
                    form.posterIdentity === "company"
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
                value={form.name}
                maxLength={160}
                onChange={(e) => set("name", e.target.value)}
                className="h-11 rounded-xl"
                placeholder="e.g. Community Tree Trail"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description (optional)</Label>
              <textarea
                id="description"
                value={form.description}
                maxLength={2000}
                rows={3}
                onChange={(e) => set("description", e.target.value)}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-base"
                placeholder="What should people expect?"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="starts">Starts (optional)</Label>
                <Input
                  id="starts"
                  type="datetime-local"
                  value={isoToLocalInput(form.startsAt)}
                  onChange={(e) =>
                    set("startsAt", e.target.value ? new Date(e.target.value).toISOString() : "")
                  }
                  className="h-11 rounded-xl"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="ends">Ends (optional)</Label>
                <Input
                  id="ends"
                  type="datetime-local"
                  value={isoToLocalInput(form.endsAt)}
                  onChange={(e) =>
                    set("endsAt", e.target.value ? new Date(e.target.value).toISOString() : "")
                  }
                  className="h-11 rounded-xl"
                />
              </div>
            </div>

            <RepeatFields
              repeat={form.repeat}
              repeatUntil={form.repeatUntil}
              onRepeatChange={(v: RepeatOption) => set("repeat", v)}
              onRepeatUntilChange={(v) => set("repeatUntil", v)}
            />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="age-min">Youngest age (optional)</Label>
                <Input
                  id="age-min"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={120}
                  value={form.ageMin}
                  onChange={(e) => set("ageMin", e.target.value)}
                  className="h-11 rounded-xl"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="age-max">Oldest age (optional)</Label>
                <Input
                  id="age-max"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={120}
                  value={form.ageMax}
                  onChange={(e) => set("ageMax", e.target.value)}
                  className="h-11 rounded-xl"
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="price">Price (optional)</Label>
              <Input
                id="price"
                value={form.priceText}
                maxLength={120}
                onChange={(e) => set("priceText", e.target.value)}
                className="h-11 rounded-xl"
                placeholder="Free, or £3 per child"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="source-url">Link (optional)</Label>
              <Input
                id="source-url"
                inputMode="url"
                value={form.sourceUrl}
                maxLength={2048}
                onChange={(e) => set("sourceUrl", e.target.value)}
                className="h-11 rounded-xl"
                placeholder="https://example.org/tree-trail"
              />
              <p className="text-xs text-[#6B7C7D]">Only http:// or https:// links are accepted.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="keywords">Highlights (comma-separated)</Label>
              <Input
                id="keywords"
                value={form.keywords}
                onChange={(e) => set("keywords", e.target.value)}
                className="h-11 rounded-xl"
                placeholder="Trees, Walking, Family"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="suitable">Suitable for (optional)</Label>
              <Input
                id="suitable"
                value={form.suitableForText}
                maxLength={280}
                onChange={(e) => set("suitableForText", e.target.value)}
                className="h-11 rounded-xl"
                placeholder="Families, pushchairs welcome"
              />
            </div>

            <fieldset className="space-y-2">
              <legend className="text-sm font-medium">SEND access</legend>
              <p className="text-xs text-[#5A6A6B]">
                SEND means special educational needs and disabilities.
              </p>
              <div className="space-y-2">
                {SEND_ACCESS_OPTIONS.map((o) => (
                  <label
                    key={o.id}
                    className={cn(
                      "flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border px-3 py-2",
                      form.sendAccess === o.id
                        ? "border-[#167C80] bg-[#E8F4F4]"
                        : "border-[#D7E4E5] bg-white",
                    )}
                  >
                    <input
                      type="radio"
                      name="send-access"
                      value={o.id}
                      checked={form.sendAccess === o.id}
                      onChange={() => set("sendAccess", o.id)}
                      className="mt-1 size-4 accent-[#167C80]"
                    />
                    <span>
                      <span className="block text-sm font-semibold text-[#14383A]">
                        {o.label}
                      </span>
                      <span className="block text-xs text-[#5A6A6B]">{o.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            {mode === "create" && !savedId ? (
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
                value={form.couponId}
                loading={optionsLoading}
                onChange={(v) => set("couponId", v)}
              />
            ) : (
              attachedCoupon && (
                <p className="rounded-xl bg-[#F0F7F7] px-3 py-2 text-sm text-[#4A5C5D]">
                  Coupon: <strong>{attachedCoupon}</strong>. Change it from the coupon&rsquo;s own edit page.
                </p>
              )
            )}

            {error && (
              <p className="text-sm text-red-600" role="alert">
                {error}
              </p>
            )}

            <div className="flex flex-wrap gap-2">
              <Button type="submit" className="bg-[#167C80] hover:bg-[#126568]">
                Continue to map pins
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
                href="/account/schedule"
                className="inline-flex h-8 items-center rounded-lg border px-3 text-sm font-medium text-[#167C80] hover:bg-[#E8F4F4]"
              >
                Cancel
              </Link>
            </div>
          </form>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void submit(isDraft ? "publish" : "save");
            }}
            className={card}
          >
            <p className="rounded-xl bg-[#E8F4F4] px-3 py-2 text-sm text-[#14383A]">
              <strong>{form.name.trim()}</strong>
              {posterLabel ? ` · ${posterLabel}` : ""}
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
              <Button
                type="submit"
                disabled={busy !== null}
                className="bg-[#167C80] hover:bg-[#126568]"
              >
                {busy === "publish" || busy === "save"
                  ? "Saving…"
                  : isDraft
                    ? "Publish activity"
                    : "Save changes"}
              </Button>
            </div>
            {pins.length === 0 && (
              <p className="text-sm text-[#5A6A6B]">
                Tap the map to add at least one pin to publish. You can still save a draft.
              </p>
            )}
          </form>
        )}
      </div>
    </AppShell>
  );
}
