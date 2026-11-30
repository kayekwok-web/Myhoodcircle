"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { ContactSection } from "@/components/activity-form/ContactSection";
import { DateTimeSection } from "@/components/activity-form/DateTimeSection";
import { PointsEditor } from "@/components/activity-form/PointsEditor";
import { WhoForSection } from "@/components/activity-form/WhoForSection";
import { CouponFields, couponFieldsError, couponHasContent } from "@/components/forms/CouponFields";
import { LinkedItemSelect } from "@/components/forms/LinkedItemSelect";
import { AppShell } from "@/components/layout/AppShell";
import { lastPostingAs, PostingAsSelect, rememberPostingAs } from "@/components/organiser/PostingAsSelect";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  activityFormToBody,
  EMPTY_ACTIVITY_FORM,
  EMPTY_COUPON_FORM,
  reuseTemplate,
  type ActivityFormData,
  type CouponFormData,
  isoToLocalInput,
} from "@/lib/activity-form";
import {
  AGE_TAGS,
  HIGHLIGHTS_PLACEHOLDER,
  MAX_DESCRIPTION_WORDS,
  countWords,
  CONFIRM_REAL_TEXT,
  DETAILS_PLACEHOLDER,
  NOTIFY_SAVERS_REMARK,
  CATEGORY_OTHER_PLACEHOLDER,
  MAX_CATEGORY_OTHER,
  MAX_HIGHLIGHTS,
  MAX_TITLE,
  publicContact,
  TITLE_PLACEHOLDER,
  RECURRING_END_MAX,
  VALIDATION,
} from "@/lib/activity-spec";
import { bookingLabel, priceRowLines } from "@/lib/price-rows";
import type { ActivityRole, CoOrganiser } from "@/lib/co-organisers";
import { categories } from "@/lib/data";
import { domainBadge, publicDomain, type OrganiserProfile } from "@/lib/organiser-types";

type Me = { email: string; displayName: string };

type Loaded = {
  id: string;
  published: boolean;
  cancelled: boolean;
  role: ActivityRole;
  form: ActivityFormData;
  coupon?: { title: string } | null;
  savedCount: number;
  coOrganisers: CoOrganiser[];
  error?: string;
};

const card =
  "space-y-4 rounded-2xl border border-[#D7E4E5] bg-white/90 p-4 shadow-[0_8px_24px_rgba(22,124,128,0.06)] sm:p-5";

function Section({
  title,
  hint,
  aside,
  children,
}: {
  title: string;
  hint?: string;
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className={card}>
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#14383A]">{title}</h2>
          {aside}
        </div>
        {hint && <p className="mt-1 text-sm text-[#5A6A6B]">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/**
 * Create, edit, copy, save-as-draft and publish for activities.
 * The server re-validates everything; checks here are only for quick feedback.
 * Co-organisers get the same form with the owner-only fields locked.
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
  const [profiles, setProfiles] = useState<OrganiserProfile[] | null>(null);
  const [loading, setLoading] = useState(mode === "edit" || Boolean(reuseId));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState<ActivityFormData>(EMPTY_ACTIVITY_FORM);
  const original = useRef<ActivityFormData | null>(null);
  const [published, setPublished] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [role, setRole] = useState<ActivityRole>("owner");
  const [savedId, setSavedId] = useState<string | null>(activityId ?? null);
  const [savedCount, setSavedCount] = useState(0);
  const [coOrganisers, setCoOrganisers] = useState<CoOrganiser[]>([]);
  const [attachedCoupon, setAttachedCoupon] = useState<string | null>(null);
  const [couponOptions, setCouponOptions] = useState<{ id: string; title: string; merchantName: string }[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(mode === "create");
  const [busy, setBusy] = useState<null | "draft" | "publish" | "save" | "cancel">(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [couponOpen, setCouponOpen] = useState(false);
  const [couponForm, setCouponForm] = useState<CouponFormData>(EMPTY_COUPON_FORM);
  const [couponSaved, setCouponSaved] = useState(false);

  const set = <K extends keyof ActivityFormData>(key: K, value: ActivityFormData[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const owner = role === "owner";
  const myself = profiles?.find((p) => p.isDefault);
  const selectedProfile =
    profiles?.find((p) => p.id === form.organiserProfileId) ?? myself ?? null;
  const postingAsMyself = !selectedProfile || selectedProfile.isDefault;
  const editing = mode === "edit";
  const isDraft = editing ? !published : true;
  const needsConfirm = owner && isDraft;

  useEffect(() => {
    void fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data: { user: Me | null }) => setMe(data.user))
      .catch(() => setMe(null));
  }, []);

  useEffect(() => {
    if (!me) return;
    void fetch("/api/organiser-profiles", { cache: "no-store" })
      .then((r) => r.json())
      .then((data: { profiles?: OrganiserProfile[] }) => setProfiles(data.profiles ?? []))
      .catch(() => setProfiles([]));
  }, [me]);

  useEffect(() => {
    if (mode !== "create" || reuseId || !profiles) return;
    const last = lastPostingAs();
    const profile = last ? profiles.find((p) => p.id === last && p.status === "active") : undefined;
    if (profile && !profile.isDefault) chooseProfile(profile);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profiles]);

  useEffect(() => {
    if (mode !== "create") return;
    void fetch("/api/link-options")
      .then((r) => r.json())
      .then((data: { coupons?: typeof couponOptions }) => setCouponOptions(data.coupons ?? []))
      .catch(() => setCouponOptions([]))
      .finally(() => setOptionsLoading(false));
  }, [mode]);

  useEffect(() => {
    const sourceId = editing ? activityId : reuseId;
    if (!sourceId) return;
    let cancelledFetch = false;
    void fetch(`/api/activities/${encodeURIComponent(sourceId)}`)
      .then(async (res) => {
        const data = (await res.json()) as Loaded;
        if (cancelledFetch) return;
        if (!res.ok || !data.form) {
          setLoadError(data.error ?? "Could not load that activity.");
          return;
        }
        if (editing) {
          setForm(data.form);
          original.current = data.form;
          setPublished(Boolean(data.published));
          setCancelled(Boolean(data.cancelled));
          setRole(data.role);
          setSavedCount(data.savedCount);
          setCoOrganisers(data.coOrganisers);
          setAttachedCoupon(data.coupon?.title ?? null);
        } else {
          const copied = reuseTemplate(data.form);
          setForm(copied.form);
          setNotice("Copied. Choose who it is posted as, and check the dates before you save.");
        }
      })
      .catch(() => !cancelledFetch && setLoadError("Could not reach the server."))
      .finally(() => !cancelledFetch && setLoading(false));
    return () => {
      cancelledFetch = true;
    };
  }, [editing, activityId, reuseId]);

  function chooseProfile(profile: OrganiserProfile) {
    const previous = selectedProfile;
    rememberPostingAs(profile.id);
    setForm((f) => {
      const c = f.contact;
      const fill = (current: string, before: string | undefined, next: string) =>
        !current || current === before ? next : current;
      return {
        ...f,
        organiserProfileId: profile.id,
        contact: {
          ...c,
          hideEmail: !profile.isDefault && profile.hideEmailFromPublic,
          phone: fill(c.phone, previous?.defaultPhone, profile.defaultPhone),
          email: fill(c.email, previous && !previous.isDefault ? previous.email : undefined, profile.isDefault ? "" : profile.email),
          website: fill(c.website, previous?.defaultWebsite, profile.defaultWebsite),
        },
      };
    });
  }

  function validate(draft: boolean): string | null {
    if (draft) return null;
    if (!form.name.trim()) return VALIDATION.title;
    if (!form.categoryId) return VALIDATION.category;
    if (form.pins.length === 0) return VALIDATION.location;
    if (form.pins.some((p) => !Number.isFinite(p.lat) || !Number.isFinite(p.lng))) return VALIDATION.pinOnMap;
    if (form.pins.some((p) => !p.label.trim())) return VALIDATION.pinName;
    if (!form.startsAt) return "Please choose a start date and time.";
    if (!form.endsAt) return VALIDATION.endRequired;
    if (form.endsAt && Date.parse(form.endsAt) <= Date.parse(form.startsAt)) return VALIDATION.endBeforeStart;
    if (form.schedule === "recurring" && form.endsAt && isoToLocalInput(form.endsAt).slice(0, 10) > RECURRING_END_MAX) {
      return VALIDATION.endTooLate;
    }
    if (countWords(form.description) > MAX_DESCRIPTION_WORDS) {
      return `The activity details can be at most ${MAX_DESCRIPTION_WORDS} words.`;
    }
    if (couponOpen && !couponSaved && (!draft || couponHasContent(couponForm))) {
      const couponError = couponFieldsError(couponForm, draft);
      if (couponError) return couponError;
    }
    if (needsConfirm && !confirmed) return VALIDATION.confirm;
    return null;
  }

  function body(draft: boolean) {
    const base = activityFormToBody(
      {
        ...form,
        organiserProfileId: selectedProfile && !selectedProfile.isDefault ? selectedProfile.id : "",
      },
      { draft, includeCoupon: mode === "create" && !savedId && !couponOpen },
    );
    return base;
  }

  async function submit(kind: "draft" | "publish" | "save") {
    setError(null);
    const draft = kind === "draft";
    const problem = validate(draft);
    setShowErrors(true);
    if (problem) {
      setError(problem);
      window.requestAnimationFrame(() => {
        document.querySelector<HTMLElement>('[aria-invalid="true"]')?.scrollIntoView({ block: "center", behavior: "smooth" });
      });
      return;
    }

    setBusy(kind);
    try {
      const target = savedId ? `/api/activities/${encodeURIComponent(savedId)}` : "/api/activities";
      const res = await fetch(target, {
        method: savedId ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body(draft)),
      });
      const data = (await res.json()) as { activity?: { id: string }; error?: string };
      if (!res.ok || !data.activity) {
        setError(data.error ?? "Could not save the activity.");
        return;
      }
      setSavedId(data.activity.id);
      if (couponOpen && !couponSaved && (!draft || couponHasContent(couponForm))) {
        const couponRes = await fetch("/api/coupons", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title: couponForm.title,
            offer: couponForm.offer,
            otherTerms: couponForm.otherTerms,
            validUntil: couponForm.validUntil || undefined,
            activityId: data.activity.id,
            organiserProfileId: selectedProfile && !selectedProfile.isDefault ? selectedProfile.id : undefined,
            draft,
          }),
        });
        const couponData = (await couponRes.json()) as { error?: string };
        if (!couponRes.ok) {
          setError(couponData.error ?? "The activity was saved, but the coupon was not.");
          return;
        }
        setCouponSaved(true);
      }
      router.push("/account/schedule");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(null);
    }
  }

  /** Saves a new activity as a draft so it has an id to invite people to, and stays on this page. */
  async function ensureSaved(): Promise<{ id: string } | { error: string }> {
    if (savedId) return { id: savedId };
    try {
      const res = await fetch("/api/activities", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body(true)),
      });
      const data = (await res.json()) as { activity?: { id: string }; error?: string };
      if (!res.ok || !data.activity) {
        return { error: data.error ?? "Add a title first so we can save a draft, then invite." };
      }
      setSavedId(data.activity.id);
      setNotice("Saved as a draft so you can invite people. Publish when you’re ready.");
      return { id: data.activity.id };
    } catch {
      return { error: "Could not reach the server." };
    }
  }

  async function cancelActivity() {
    if (!savedId) return;
    setBusy("cancel");
    setError(null);
    try {
      const res = await fetch(`/api/activities/${encodeURIComponent(savedId)}/cancel`, { method: "POST" });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Could not cancel the activity.");
        setCancelOpen(false);
        return;
      }
      router.push("/account/schedule");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(null);
    }
  }

  const heading = editing
    ? !owner
      ? "Edit activity (co-organiser)"
      : published
        ? "Edit activity"
        : "Edit draft"
    : reuseId
      ? "Copy an activity"
      : "Create an activity";

  const preview = useMemo(() => {
    const badge = selectedProfile
      ? domainBadge(
          publicDomain({
            email: selectedProfile.email,
            showDomain: selectedProfile.showDomain,
            verifiedAt: selectedProfile.verifiedAt,
          }),
        )
      : null;
    return {
      organiser: selectedProfile ? (selectedProfile.isDefault ? me?.displayName || "Myself" : selectedProfile.organiserName) : "",
      badge,
      priceLines: priceRowLines(form.priceRows),
      booking: bookingLabel(form.bookingMode),
      ages: AGE_TAGS.filter((t) => form.ageTags.includes(t.id)).map((t) => t.label),
      contact: publicContact(form.contact),
    };
  }, [form, selectedProfile, me]);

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
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">Sign in to continue</h1>
          <p className="text-sm text-[#5A6A6B]">Create a free MHC account to post and edit activities.</p>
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

  const canCancel = editing && published && !cancelled;

  return (
    <AppShell>
      <form
        className="mhc-form mx-auto w-full max-w-2xl space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          void submit(isDraft ? "publish" : "save");
        }}
        noValidate
      >
        <header className="space-y-2">
          <p className="text-sm font-medium text-[#F28C5B]">Activities</p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">{heading}</h1>
          {notice && (
            <p className="rounded-xl bg-[#FFF4EC] px-3 py-2 text-sm text-[#14383A]" role="status">
              {notice}
            </p>
          )}
          {cancelled && (
            <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700" role="status">
              This activity was cancelled.
            </p>
          )}
          {!owner && (
            <p className="rounded-xl bg-[#E8F4F4] px-3 py-2 text-sm text-[#14383A]">
              You are a co-organiser. You can edit the details and cancel. The title, category, price, booking link and
              who posts it stay with the person who created it.
            </p>
          )}
        </header>

        {owner && (
          <section className={card}>
            {profiles === null ? (
              <p className="text-sm text-[#5A6A6B]">Loading your profiles…</p>
            ) : (
              <PostingAsSelect
                profiles={profiles}
                selectedId={selectedProfile?.id ?? ""}
                onSelect={(id) => {
                  const profile = profiles.find((p) => p.id === id);
                  if (profile) chooseProfile(profile);
                }}
                onCreated={(profile) => {
                  setProfiles((list) => [...(list ?? []), profile]);
                  chooseProfile(profile);
                }}
              />
            )}
          </section>
        )}

        <Section title="Basic info">
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor="activity-title">Title</Label>
              <span className="text-xs text-[#6B7C7D]">
                {form.name.length}/{MAX_TITLE}
              </span>
            </div>
            <Input
              id="activity-title"
              value={form.name}
              maxLength={MAX_TITLE}
              disabled={!owner}
              placeholder={TITLE_PLACEHOLDER}
              onChange={(e) => set("name", e.target.value)}
              aria-invalid={(showErrors && !form.name.trim()) || undefined}
              className="h-11 rounded-xl"
            />
            {showErrors && !form.name.trim() && <p className="text-xs text-red-600">{VALIDATION.title}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="activity-category">Category</Label>
            <select
              id="activity-category"
              value={form.categoryId}
              disabled={!owner}
              onChange={(e) => set("categoryId", e.target.value)}
              aria-invalid={(showErrors && !form.categoryId) || undefined}
              className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 sm:w-80"
            >
              <option value="">Choose a category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {showErrors && !form.categoryId && <p className="text-xs text-red-600">{VALIDATION.category}</p>}
            {form.categoryId === "cat-other" && (
              <Input
                id="activity-category-other"
                aria-label="Your category"
                value={form.categoryOther}
                maxLength={MAX_CATEGORY_OTHER}
                disabled={!owner}
                placeholder={CATEGORY_OTHER_PLACEHOLDER}
                onChange={(e) => set("categoryOther", e.target.value)}
                className="h-11 rounded-xl sm:w-80"
              />
            )}
          </div>
          <div className="space-y-2">
            <div className="flex items-baseline justify-between gap-2">
              <Label htmlFor="activity-highlights">Highlights</Label>
              <span className="text-xs text-[#6B7C7D]">
                {form.highlights.length}/{MAX_HIGHLIGHTS}
              </span>
            </div>
            <Input
              id="activity-highlights"
              value={form.highlights}
              maxLength={MAX_HIGHLIGHTS}
              placeholder={HIGHLIGHTS_PLACEHOLDER}
              onChange={(e) => set("highlights", e.target.value)}
              className="h-11 rounded-xl"
            />
          </div>
        </Section>

        <Section title="Date & time">
          <DateTimeSection form={form} set={set} showErrors={showErrors} />
        </Section>

        <Section title="Entry Details">
          <WhoForSection form={form} set={set} lockedPrice={!owner} />
        </Section>

        <Section title="Location & Map Pins">
          <PointsEditor
            value={{
              pins: form.pins,
              locationLabel: form.locationLabel,
              locationDetail: form.locationDetail,
              locationTags: form.locationTags,
              locationTagsOther: form.locationTagsOther,
            }}
            onChange={(next) => setForm((f) => ({ ...f, ...next }))}
            organiserName={selectedProfile && !selectedProfile.isDefault ? selectedProfile.organiserName : undefined}
            organiserAddress={selectedProfile && !selectedProfile.isDefault ? selectedProfile.defaultAddress : undefined}
            canPrefill={mode === "create" && !reuseId}
            showErrors={showErrors}
          />
        </Section>

        <Section title="Contact & links">
          <ContactSection
            contact={form.contact}
            onChange={(c) => set("contact", c)}
            simple={postingAsMyself}
            knownEmails={[me?.email ?? "", selectedProfile?.email ?? ""]}
            invite={
              owner
                ? { activityId: savedId, ensureSaved, initial: coOrganisers }
                : undefined
            }
          />
        </Section>

        <Section
          title="Activity Details"
          aside={
            <span
              className={`shrink-0 whitespace-nowrap text-xs ${countWords(form.description) > MAX_DESCRIPTION_WORDS ? "text-red-600" : "text-[#6B7C7D]"}`}
              data-testid="details-word-count"
            >
              {countWords(form.description)}/{MAX_DESCRIPTION_WORDS} words
            </span>
          }
        >
          <div className="space-y-2">
            <Label htmlFor="activity-description" className="sr-only">
              Activity details
            </Label>
            <textarea
              id="activity-description"
              value={form.description}
              rows={8}
              placeholder={DETAILS_PLACEHOLDER}
              onChange={(e) => set("description", e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-base"
            />
          </div>
        </Section>

        {owner && !attachedCoupon && (
          <Section title="Coupon">
            <button
              type="button"
              aria-expanded={couponOpen}
              onClick={() => setCouponOpen((open) => !open)}
              className="inline-flex h-11 items-center rounded-xl border border-[#167C80] px-4 text-sm font-semibold text-[#167C80] hover:bg-[#E8F4F4]"
            >
              Add a coupon for this event
            </button>
            {couponOpen && (
              <CouponFields
                idPrefix="event-coupon"
                value={couponForm}
                onChange={(patch) => setCouponForm((current) => ({ ...current, ...patch }))}
                profiles={profiles}
                profileId={selectedProfile && !selectedProfile.isDefault ? selectedProfile.id : ""}
                hidePostingAs
                hideLinkedActivity
                activities={[]}
                activitiesLoading={false}
              />
            )}
          </Section>
        )}

        <Section title="Updates & publishing">
          <div className="space-y-1">
            <label className="flex items-center gap-2 text-sm font-medium text-[#14383A]">
              <input
                type="checkbox"
                role="switch"
                className="size-4 accent-[#167C80]"
                checked={form.notifySavers}
                onChange={(e) => set("notifySavers", e.target.checked)}
              />
              Notify saved users of updates
            </label>
            <p className="pl-6 text-xs text-[#6B7C7D]">{NOTIFY_SAVERS_REMARK}</p>
          </div>
          {owner && !couponOpen &&
            (mode === "create" && !savedId ? (
              !postingAsMyself && (
                <LinkedItemSelect
                  id="activity-coupon"
                  label="Attach a coupon (optional)"
                  hint="One activity, one coupon. Shown on the activity page."
                  noneLabel="No coupon"
                  emptyText="You have no free coupons yet. Post a coupon first, then attach it here."
                  options={couponOptions.map((c) => ({ id: c.id, label: `${c.title} · ${c.merchantName}` }))}
                  value={form.couponId}
                  loading={optionsLoading}
                  onChange={(v) => set("couponId", v)}
                />
              )
            ) : (
              attachedCoupon && (
                <p className="rounded-xl bg-[#F0F7F7] px-3 py-2 text-sm text-[#14383A]">
                  Coupon attached: <strong>{attachedCoupon}</strong>
                </p>
              )
            ))}
          {needsConfirm && (
            <label className="flex items-start gap-2 rounded-xl bg-[#F0F7F7] px-3 py-2 text-sm text-[#14383A]">
              <input
                type="checkbox"
                className="mt-0.5 size-4 accent-[#167C80]"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
              />
              <span>💡 {CONFIRM_REAL_TEXT}</span>
            </label>
          )}
        </Section>

        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}

        <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center gap-2 rounded-2xl border border-[#D7E4E5] bg-white/95 p-3 backdrop-blur">
          <Button type="button" variant="outline" className="h-11" onClick={() => {
              setShowErrors(true);
              setPreviewOpen(true);
            }}
          >
            Preview
          </Button>
          {isDraft && owner && (
            <Button type="button" variant="outline" className="h-11" disabled={busy !== null} onClick={() => void submit("draft")}>
              {busy === "draft" ? "Saving…" : "Save draft"}
            </Button>
          )}
          <Button type="submit" className="h-11 bg-[#167C80] hover:bg-[#126568]" disabled={busy !== null}>
            {isDraft ? (busy === "publish" ? "Publishing…" : "Publish") : busy === "save" ? "Saving…" : "Save changes"}
          </Button>
          {canCancel && (
            <Button type="button" variant="destructive" className="ml-auto h-11" onClick={() => setCancelOpen(true)}>
              Cancel activity
            </Button>
          )}
        </div>
      </form>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel this activity?</DialogTitle>
            <DialogDescription>
              {savedCount > 0
                ? `${savedCount} ${savedCount === 1 ? "person has" : "people have"} saved it and will be told it was cancelled.`
                : "It will be marked as cancelled."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelOpen(false)}>
              Keep it
            </Button>
            <Button variant="destructive" disabled={busy === "cancel"} onClick={() => void cancelActivity()}>
              Yes, cancel it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{form.name.trim() || "Untitled activity"}</DialogTitle>
            <DialogDescription>
              {preview.organiser}
              {preview.badge ? ` ${preview.badge}` : ""}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3 text-sm">
            <p>
              {form.startsAt
                ? new Date(form.startsAt).toLocaleString("en-GB", {
                    dateStyle: "full",
                    timeStyle: "short",
                  })
                : "No date chosen yet"}
              {form.schedule === "recurring" ? " · repeats" : ""}
            </p>
            {form.pins.length > 0 && (
              <ol className="list-decimal space-y-1 pl-5">
                {form.pins.map((p, i) => (
                  <li key={i}>
                    {p.label || "Unnamed point"}
                    {i === 0 && form.locationDetail ? `, ${form.locationDetail}` : ""}
                    {i === 0 ? " (default destination)" : ""}
                  </li>
                ))}
              </ol>
            )}
            {form.description && <p className="whitespace-pre-wrap">{form.description}</p>}
            <div className="text-[#5A6A6B]">
              {preview.priceLines.map((line, i) => (
                <p key={i}>{line}</p>
              ))}
              <p>{preview.booking}</p>
              {preview.ages.length > 0 && <p>{preview.ages.join(" · ")}</p>}
            </div>
            {form.notes && <p className="whitespace-pre-wrap text-[#5A6A6B]">{form.notes}</p>}
            {preview.contact && (
              <ul className="space-y-0.5">
                {Object.entries(preview.contact).map(([k, v]) => (
                  <li key={k}>
                    <span className="capitalize text-[#5A6A6B]">{k}:</span> {Array.isArray(v) ? v.join(", ") : v}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
