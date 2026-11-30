"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { CoOrganisersSection } from "@/components/activity-form/CoOrganisersSection";
import { ContactSection } from "@/components/activity-form/ContactSection";
import { DateTimeSection } from "@/components/activity-form/DateTimeSection";
import { PointsEditor } from "@/components/activity-form/PointsEditor";
import { WhoForSection } from "@/components/activity-form/WhoForSection";
import { LinkedItemSelect } from "@/components/forms/LinkedItemSelect";
import { AppShell } from "@/components/layout/AppShell";
import { lastPostingAs, PostingAsSelect, rememberPostingAs } from "@/components/organiser/PostingAsSelect";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { significantChanges, savedCountPrompt, describeChanges, type ChangeSnapshot } from "@/lib/activity-changes";
import {
  activityFormToBody,
  EMPTY_ACTIVITY_FORM,
  reuseTemplate,
  type ActivityFormData,
} from "@/lib/activity-form";
import {
  AGE_TAGS,
  HIGHLIGHTS_PLACEHOLDER,
  MAX_DESCRIPTION,
  MAX_HIGHLIGHTS,
  MAX_TITLE,
  MYSELF_SAFETY_NOTE,
  NOTES_PLACEHOLDER,
  publicContact,
  TITLE_PLACEHOLDER,
  VALIDATION,
} from "@/lib/activity-spec";
import { priceAndBookingLine } from "@/lib/price-rows";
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

function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className={card}>
      <div>
        <h2 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#14383A]">{title}</h2>
        {hint && <p className="mt-1 text-sm text-[#5A6A6B]">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

function snapshot(form: ActivityFormData): ChangeSnapshot {
  return {
    startsAt: form.startsAt || null,
    endsAt: form.endsAt || null,
    allDay: form.allDay,
    recurrence: form.schedule === "recurring" ? form.pattern : null,
    recurrenceEndsOn: form.repeatUntil || null,
    recurrenceCount: form.repeatCount === "" ? null : Number(form.repeatCount),
    recurrenceSkip: form.skipDates,
    locationLabel: form.locationLabel,
    pins: form.pins.map((p) => ({ label: p.label, lat: p.lat, lng: p.lng, type: p.type })),
    occurrenceChanges: form.occurrenceChanges,
  };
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
  const [notifyPrompt, setNotifyPrompt] = useState<null | { count: number; what: string }>(null);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const set = <K extends keyof ActivityFormData>(key: K, value: ActivityFormData[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  const owner = role === "owner";
  const myself = profiles?.find((p) => p.isDefault);
  const selectedProfile =
    profiles?.find((p) => p.id === form.organiserProfileId) ?? myself ?? null;
  const postingAsMyself = !selectedProfile || selectedProfile.isDefault;
  const editing = mode === "edit";
  const isDraft = editing ? !published : true;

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
          phone: fill(c.phone, previous?.defaultPhone, profile.defaultPhone),
          email: fill(c.email, previous?.email, profile.isDefault ? me?.email ?? "" : profile.email),
          address: fill(c.address, previous?.defaultAddress, profile.defaultAddress),
          website: fill(c.website, previous?.defaultWebsite, profile.defaultWebsite),
        },
      };
    });
  }

  function validate(draft: boolean): string | null {
    if (draft) return null;
    if (!form.name.trim()) return VALIDATION.title;
    if (form.pins.length === 0) return VALIDATION.location;
    if (form.pins.some((p) => !Number.isFinite(p.lat) || !Number.isFinite(p.lng))) return VALIDATION.pinOnMap;
    if (form.pins.some((p) => !p.label.trim())) return VALIDATION.pinName;
    if (!form.startsAt) return "Please choose a start date and time.";
    if (form.schedule === "single" && !form.endsAt) return VALIDATION.endRequired;
    if (form.endsAt && Date.parse(form.endsAt) <= Date.parse(form.startsAt)) return VALIDATION.endBeforeStart;
    return null;
  }

  function body(draft: boolean, notifySavers: boolean) {
    const base = activityFormToBody(
      {
        ...form,
        notifySavers,
        organiserProfileId: selectedProfile && !selectedProfile.isDefault ? selectedProfile.id : "",
      },
      { draft, includeCoupon: mode === "create" && !savedId },
    );
    return base;
  }

  async function submit(kind: "draft" | "publish" | "save", notifyChoice?: boolean) {
    const notifySavers = notifyChoice ?? true;
    setError(null);
    const draft = kind === "draft";
    const problem = validate(draft);
    setShowErrors(!draft && problem !== null);
    if (problem) return setError(problem);

    if (kind === "save" && published && savedCount > 0 && original.current && notifyChoice === undefined) {
      const kinds = significantChanges(snapshot(original.current), snapshot(form));
      if (kinds.length > 0) {
        setNotifyPrompt({ count: savedCount, what: describeChanges(kinds).join(" and ") });
        return;
      }
    }

    setBusy(kind);
    try {
      const target = savedId ? `/api/activities/${encodeURIComponent(savedId)}` : "/api/activities";
      const res = await fetch(target, {
        method: savedId ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body(draft, notifySavers)),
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
      price: priceAndBookingLine(form.priceRows, form.bookingMode),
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
        className="mx-auto w-full max-w-2xl space-y-5"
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
            {postingAsMyself && <p className="text-sm text-[#5A6A6B]">{MYSELF_SAFETY_NOTE}</p>}
          </section>
        )}

        <Section title="Basic info">
          <div className="space-y-2">
            <Label htmlFor="activity-title">
              Title <span className="text-[#B5532A]">★</span>
            </Label>
            <Input
              id="activity-title"
              value={form.name}
              maxLength={MAX_TITLE}
              disabled={!owner}
              placeholder={TITLE_PLACEHOLDER}
              onChange={(e) => set("name", e.target.value)}
              className="h-11 rounded-xl"
            />
            <p className="text-xs text-[#6B7C7D]">
              {form.name.length}/{MAX_TITLE}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="activity-category">
              Category <span className="text-[#B5532A]">★</span>
            </Label>
            <select
              id="activity-category"
              value={form.categoryId}
              disabled={!owner}
              onChange={(e) => set("categoryId", e.target.value)}
              className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base sm:w-80"
            >
              <option value="">Choose a category</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="activity-highlights">Highlights</Label>
            <Input
              id="activity-highlights"
              value={form.highlights}
              maxLength={MAX_HIGHLIGHTS}
              placeholder={HIGHLIGHTS_PLACEHOLDER}
              onChange={(e) => set("highlights", e.target.value)}
              className="h-11 rounded-xl"
            />
            <p className="text-xs text-[#6B7C7D]">
              {form.highlights.length}/{MAX_HIGHLIGHTS}
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="activity-description">Description</Label>
            <textarea
              id="activity-description"
              value={form.description}
              maxLength={MAX_DESCRIPTION}
              rows={6}
              onChange={(e) => set("description", e.target.value)}
              className="w-full rounded-xl border border-input bg-background px-3 py-2 text-base"
            />
            <p className="text-xs text-[#6B7C7D]">
              {form.description.length}/{MAX_DESCRIPTION}
            </p>
          </div>
        </Section>

        <Section title="Date & time">
          <DateTimeSection form={form} set={set} showErrors={showErrors} />
        </Section>

        <Section title="Who it’s for">
          <WhoForSection form={form} set={set} showPrice={owner && !postingAsMyself} lockedPrice={!owner} />
        </Section>

        <Section title="Where">
          <PointsEditor
            value={{
              pins: form.pins,
              locationLabel: form.locationLabel,
              locationTags: form.locationTags,
              locationTagsOther: form.locationTagsOther,
            }}
            onChange={(next) => setForm((f) => ({ ...f, ...next }))}
            organiserName={selectedProfile && !selectedProfile.isDefault ? selectedProfile.organiserName : undefined}
            organiserAddress={selectedProfile && !selectedProfile.isDefault ? selectedProfile.defaultAddress : undefined}
            showErrors={showErrors}
          />
        </Section>

        <Section title="Additional notes">
          <textarea
            value={form.notes}
            rows={4}
            aria-label="Additional notes"
            placeholder={NOTES_PLACEHOLDER}
            onChange={(e) => set("notes", e.target.value)}
            className="w-full rounded-xl border border-input bg-background px-3 py-2 text-base"
          />
        </Section>

        <Section title="Contact for this activity">
          <ContactSection contact={form.contact} onChange={(c) => set("contact", c)} simple={postingAsMyself} />
        </Section>

        {owner && !postingAsMyself && (
          <Section title="Co-organisers">
            <CoOrganisersSection activityId={editing ? savedId : null} initial={coOrganisers} />
          </Section>
        )}

        <Section
          title="Updates & publishing"
          hint="Save a draft to keep working, or publish when you’re ready. People who saved this activity are told about big changes, and you choose whether to notify them."
        >
          {owner &&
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
        </Section>

        {error && (
          <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            {error}
          </p>
        )}

        <div className="sticky bottom-0 -mx-1 flex flex-wrap items-center gap-2 rounded-2xl border border-[#D7E4E5] bg-white/95 p-3 backdrop-blur">
          <Button type="button" variant="outline" className="h-11" onClick={() => setPreviewOpen(true)}>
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

      <Dialog open={notifyPrompt !== null} onOpenChange={(open) => !open && setNotifyPrompt(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{notifyPrompt ? savedCountPrompt(notifyPrompt.count) : ""}</DialogTitle>
            <DialogDescription>You changed {notifyPrompt?.what}.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setNotifyPrompt(null);
                void submit("save", false);
              }}
            >
              Don’t notify
            </Button>
            <Button
              className="bg-[#167C80] hover:bg-[#126568]"
              onClick={() => {
                setNotifyPrompt(null);
                void submit("save", true);
              }}
            >
              Notify them
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
                    timeStyle: form.allDay ? undefined : "short",
                  })
                : "No date chosen yet"}
              {form.schedule === "recurring" ? " · repeats" : ""}
            </p>
            {form.pins.length > 0 && (
              <ol className="list-decimal space-y-1 pl-5">
                {form.pins.map((p, i) => (
                  <li key={i}>
                    {p.label || "Unnamed point"}
                    {i === 0 ? " (default destination)" : ""}
                  </li>
                ))}
              </ol>
            )}
            {form.description && <p className="whitespace-pre-wrap">{form.description}</p>}
            <p className="text-[#5A6A6B]">
              {[preview.price, ...preview.ages].filter(Boolean).join(" · ")}
            </p>
            {form.notes && <p className="whitespace-pre-wrap text-[#5A6A6B]">{form.notes}</p>}
            {preview.contact && (
              <ul className="space-y-0.5">
                {Object.entries(preview.contact).map(([k, v]) => (
                  <li key={k}>
                    <span className="capitalize text-[#5A6A6B]">{k}:</span> {v}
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
