"use client";

import { ChevronDown, Search } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { activityFormToBody, type ActivityFormData } from "@/lib/activity-form";
import { activities as seedActivities, coupons as seedCoupons } from "@/lib/data";
import { isActivityHidden, isCouponHidden } from "@/lib/hides";
import {
  activityRow,
  buildSections,
  couponRow,
  mergeRows,
  todayKey,
  type KindFilter,
  type OwnershipFilter,
  type ScheduleRow,
} from "@/lib/schedule";
import { SEND_FILTER_OPTIONS, sendBadgeLabel, type SendChoice } from "@/lib/send-access";
import type { Activity, Coupon } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useFavourites } from "@/store/favourites";
import { useHiddenKeys } from "@/store/hides";

type Mine = {
  signedIn: boolean;
  activities: Activity[];
  coOrganised?: Activity[];
  coupons: Coupon[];
};

const KIND_OPTIONS: Array<{ id: KindFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "activity", label: "Activities" },
  { id: "coupon", label: "Coupons" },
];
const OWNERSHIP_OPTIONS: Array<{ id: OwnershipFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "own", label: "Own" },
  { id: "co", label: "Co-organised" },
  { id: "saved", label: "Saved" },
];

const actionClass =
  "inline-flex min-h-10 min-w-20 items-center justify-center rounded-lg border px-3 text-sm font-medium text-[#167C80] hover:bg-[#E8F4F4]";

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ id: T; label: string }>;
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-xl border border-[#D7E4E5] bg-white p-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "min-h-9 flex-1 rounded-lg px-3 text-sm font-medium whitespace-nowrap",
            value === o.id ? "bg-[#167C80] text-white" : "text-[#4A5C5D] hover:bg-[#E8F4F4]",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function Chip({ children, tone }: { children: React.ReactNode; tone: "teal" | "orange" | "grey" | "amber" }) {
  const tones = {
    teal: "bg-[#E8F4F4] text-[#126568]",
    orange: "bg-[#FDEEE5] text-[#B4532A]",
    grey: "bg-[#EFF2F2] text-[#4A5C5D]",
    amber: "bg-[#FFF3D6] text-[#8A5A00]",
  };
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-xs font-semibold", tones[tone])}>
      {children}
    </span>
  );
}

function Row({
  row,
  publishing,
  problem,
  onPublish,
  onUnsave,
}: {
  row: ScheduleRow;
  publishing: boolean;
  problem: string | null;
  onPublish: (row: ScheduleRow) => void;
  onUnsave: (row: ScheduleRow) => void;
}) {
  return (
    <li
      data-testid="schedule-row"
      data-kind={row.kind}
      data-ownership={row.ownership}
      className="space-y-2 rounded-2xl border border-[#D7E4E5] bg-white p-3 sm:p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap gap-1.5">
            <Chip tone={row.kind === "activity" ? "teal" : "orange"}>
              {row.kind === "activity" ? "Activity" : "Coupon"}
            </Chip>
            <Chip tone="grey">
              {row.ownership === "own" ? "Own" : row.ownership === "co" ? "Co-organiser" : "Saved"}
            </Chip>
            {row.draft && <Chip tone="amber">Draft</Chip>}
            {sendBadgeLabel(row.sendAccess ?? undefined) && (
              <Chip tone="teal">{sendBadgeLabel(row.sendAccess ?? undefined)}</Chip>
            )}
          </div>
          {row.href ? (
            <Link
              href={row.href}
              className="block font-semibold break-words text-[#14383A] hover:underline"
            >
              {row.title}
            </Link>
          ) : (
            <p className="font-semibold break-words text-[#14383A]">{row.title}</p>
          )}
          <p className="text-sm text-[#5A6A6B]">
            {row.byline ? `${row.byline} · ` : ""}
            {row.dateLabel}
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
          {row.draft && row.editHref && (
            <>
              <Link href={row.editHref} aria-label={`Edit ${row.title}`} className={actionClass}>
                Edit
              </Link>
              <Button
                type="button"
                disabled={publishing}
                aria-label={`Publish ${row.title}`}
                onClick={() => onPublish(row)}
                className="min-h-10 min-w-20 bg-[#167C80] hover:bg-[#126568]"
              >
                {publishing ? "Publishing…" : "Publish"}
              </Button>
            </>
          )}
          {!row.draft && row.editHref && (
            <Link href={row.editHref} aria-label={`Edit ${row.title}`} className={actionClass}>
              Edit
            </Link>
          )}
          {row.copyHref && (
            <Link href={row.copyHref} aria-label={`Copy ${row.title}`} className={actionClass}>
              Copy
            </Link>
          )}
          {row.favouriteKey && (
            <Button
              type="button"
              variant="outline"
              aria-label={`Unsave ${row.title}`}
              onClick={() => onUnsave(row)}
              className="min-h-10 min-w-20"
            >
              Unsave
            </Button>
          )}
        </div>
      </div>
      {problem && (
        <p role="alert" className="text-sm text-red-600">
          {problem}{" "}
          {row.editHref && (
            <Link href={row.editHref} className="font-medium underline">
              Finish in the editor
            </Link>
          )}
        </p>
      )}
    </li>
  );
}

function Section({
  title,
  count,
  children,
}: {
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title} className="space-y-3">
      <h2 className="font-[family-name:var(--font-display)] text-xl font-bold text-[#14383A]">
        {title} <span className="text-sm font-medium text-[#5A6A6B]">({count})</span>
      </h2>
      {children}
    </section>
  );
}

export function ScheduleView() {
  const favourites = useFavourites((s) => s.keys);
  const toggleFavourite = useFavourites((s) => s.toggle);
  const hidden = useHiddenKeys();

  const [mine, setMine] = useState<Mine | null>(null);
  const [published, setPublished] = useState<{ activities: Activity[]; coupons: Coupon[] }>({
    activities: [],
    coupons: [],
  });
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<KindFilter>("all");
  const [ownership, setOwnership] = useState<OwnershipFilter>("all");
  const [send, setSend] = useState<SendChoice[]>([]);
  const [yearToggles, setYearToggles] = useState<Record<number, boolean>>({});
  const [publishingKey, setPublishingKey] = useState<string | null>(null);
  const [problems, setProblems] = useState<Record<string, string>>({});
  const [today] = useState(() => todayKey());
  const currentYear = Number(today.slice(0, 4));

  useEffect(() => {
    void useFavourites.persist.rehydrate();
  }, []);

  const loadMine = useCallback(async () => {
    try {
      const res = await fetch("/api/mine");
      const data = (await res.json()) as Mine;
      setMine({
        signedIn: Boolean(data.signedIn),
        activities: data.activities ?? [],
        coupons: data.coupons ?? [],
      });
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadMine();
    void Promise.all([
      fetch("/api/activities").then((r) => r.json()),
      fetch("/api/coupons").then((r) => r.json()),
    ])
      .then(([a, c]: [{ activities?: Activity[] }, { coupons?: Coupon[] }]) =>
        setPublished({ activities: a.activities ?? [], coupons: c.coupons ?? [] }),
      )
      .catch(() => undefined);
  }, [loadMine]);

  const rows = useMemo(() => {
    if (!mine?.signedIn) return [];
    const all: ScheduleRow[] = [
      ...mine.activities.map((a) => activityRow(a, "own", today)),
      ...(mine.coOrganised ?? []).map((a) => activityRow(a, "co", today)),
      ...mine.coupons.map((c) => couponRow(c, "own")),
    ];
    const activityPool = new Map<string, Activity>();
    for (const a of [...seedActivities, ...published.activities]) activityPool.set(a.id, a);
    const couponPool = new Map<string, Coupon>();
    for (const c of [...seedCoupons, ...published.coupons]) couponPool.set(c.id, c);
    // Saved rows honour hides; the user's own rows never do.
    for (const key of favourites) {
      const [type, ...rest] = key.split(":");
      const id = rest.join(":");
      if (type === "activity") {
        const a = activityPool.get(id);
        if (a && !isActivityHidden(hidden, a)) all.push(activityRow(a, "saved", today));
      } else if (type === "coupon") {
        const c = couponPool.get(id);
        if (c && !isCouponHidden(hidden, c)) all.push(couponRow(c, "saved"));
      }
    }
    return mergeRows(all);
  }, [mine, published, favourites, hidden, today]);

  const sections = useMemo(
    () => buildSections(rows, { kind, ownership, query, send }, today),
    [rows, kind, ownership, query, send, today],
  );

  async function publish(row: ScheduleRow) {
    setPublishingKey(row.key);
    setProblems((p) => {
      const next = { ...p };
      delete next[row.key];
      return next;
    });
    try {
      let res: Response;
      if (row.kind === "activity") {
        const get = await fetch(`/api/activities/${encodeURIComponent(row.id)}`);
        const got = (await get.json()) as { form?: ActivityFormData; error?: string };
        if (!get.ok || !got.form) throw new Error(got.error ?? "Could not load the draft.");
        res = await fetch(`/api/activities/${encodeURIComponent(row.id)}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(activityFormToBody(got.form, { draft: false, includeCoupon: false })),
        });
      } else {
        const get = await fetch(`/api/coupons/${encodeURIComponent(row.id)}`);
        const got = (await get.json()) as { coupon?: Coupon; error?: string };
        if (!get.ok || !got.coupon) throw new Error(got.error ?? "Could not load the draft.");
        const c = got.coupon;
        res = await fetch(`/api/coupons/${encodeURIComponent(row.id)}`, {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            title: c.title,
            merchantName: c.merchantName,
            offer: c.offer,
            validUntil: c.validUntil || undefined,
            activityId: c.activityId || undefined,
            draft: false,
          }),
        });
      }
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? "Could not publish.");
      await loadMine();
    } catch (err) {
      const message = err instanceof Error ? err.message : "Could not publish.";
      setProblems((p) => ({ ...p, [row.key]: `Can't publish yet: ${message}` }));
    } finally {
      setPublishingKey(null);
    }
  }

  function unsave(row: ScheduleRow) {
    if (row.favouriteKey) toggleFavourite(row.favouriteKey);
  }

  const renderRows = (list: ScheduleRow[]) => (
    <ul className="space-y-2">
      {list.map((row) => (
        <Row
          key={row.key}
          row={row}
          publishing={publishingKey === row.key}
          problem={problems[row.key] ?? null}
          onPublish={(r) => void publish(r)}
          onUnsave={unsave}
        />
      ))}
    </ul>
  );

  if (failed) {
    return (
      <AppShell>
        <p role="alert" className="text-sm text-red-600">
          Could not load your schedule. Check your connection and refresh.
        </p>
      </AppShell>
    );
  }

  if (!mine) {
    return (
      <AppShell>
        <p className="text-sm text-[#5A6A6B]">Loading your schedule…</p>
      </AppShell>
    );
  }

  if (!mine.signedIn) {
    return (
      <AppShell>
        <div className="mx-auto max-w-lg space-y-4 rounded-2xl border border-[#D7E4E5] bg-white/90 p-5">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            My schedule
          </h1>
          <p className="text-sm text-[#5A6A6B]">
            Sign in to see your drafts, your upcoming activities and coupons, and the ones you saved.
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

  const nothingMatches =
    sections.drafts.length + sections.upcoming.length + sections.past.length === 0;
  const filtering =
    query.trim() !== "" || kind !== "all" || ownership !== "all" || send.length > 0;
  const pastCount = sections.past.reduce((n, g) => n + g.rows.length, 0);

  return (
    <AppShell>
      <div className="mx-auto max-w-3xl space-y-6">
        <header className="space-y-2">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            My schedule
          </h1>
          <p className="text-sm text-[#5A6A6B]">
            Your drafts, what is coming up, and what you saved on this device.
          </p>
        </header>

        <div className="space-y-3">
          <div className="relative">
            <Search aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#5A6A6B]" />
            <Input
              type="search"
              aria-label="Search my schedule"
              placeholder="Search titles, places, keywords, offers"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-11 rounded-xl pl-9"
            />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Segmented label="Type" value={kind} options={KIND_OPTIONS} onChange={setKind} />
            <Segmented
              label="Ownership"
              value={ownership}
              options={OWNERSHIP_OPTIONS}
              onChange={setOwnership}
            />
          </div>
          <div role="group" aria-label="SEND" className="flex flex-wrap gap-2">
            {SEND_FILTER_OPTIONS.map((o) => {
              const on = send.includes(o.id);
              return (
                <button
                  key={o.id}
                  type="button"
                  data-testid={`send-${o.id}`}
                  aria-pressed={on}
                  onClick={() =>
                    setSend(on ? send.filter((s) => s !== o.id) : [...send, o.id])
                  }
                  className={cn(
                    "min-h-10 rounded-full border px-4 text-sm font-medium",
                    on
                      ? "border-[#167C80] bg-[#167C80] text-white"
                      : "border-[#D7E4E5] bg-white text-[#4A5C5D] hover:bg-[#E8F4F4]",
                  )}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
        </div>

        {nothingMatches && (
          <p className="rounded-2xl border border-dashed border-[#D7E4E5] bg-white/70 p-4 text-sm text-[#5A6A6B]">
            {filtering
              ? "Nothing matches your search and filters."
              : "Nothing here yet. Create an activity or coupon, or tap the heart on ones you like."}
          </p>
        )}

        {sections.drafts.length > 0 && (
          <Section title="Drafts" count={sections.drafts.length}>
            {renderRows(sections.drafts)}
          </Section>
        )}

        {sections.upcoming.length > 0 && (
          <Section title="Upcoming" count={sections.upcoming.length}>
            {renderRows(sections.upcoming)}
          </Section>
        )}

        {sections.past.length > 0 && (
          <Section title="Past" count={pastCount}>
            <div className="space-y-3">
              {sections.past.map((group) => {
                const open = yearToggles[group.year] ?? group.year === currentYear;
                return (
                  <div key={group.year} className="space-y-2">
                    <button
                      type="button"
                      aria-expanded={open}
                      aria-controls={`past-${group.year}`}
                      onClick={() => setYearToggles((t) => ({ ...t, [group.year]: !open }))}
                      className="flex min-h-11 w-full items-center justify-between rounded-xl border border-[#D7E4E5] bg-[#F4F9F9] px-3 text-left font-semibold text-[#14383A]"
                    >
                      <span>
                        {group.year}{" "}
                        <span className="text-sm font-medium text-[#5A6A6B]">({group.rows.length})</span>
                      </span>
                      <ChevronDown aria-hidden className={cn("size-4 transition-transform", open && "rotate-180")} />
                    </button>
                    {open && <div id={`past-${group.year}`}>{renderRows(group.rows)}</div>}
                  </div>
                );
              })}
            </div>
          </Section>
        )}
      </div>
    </AppShell>
  );
}
