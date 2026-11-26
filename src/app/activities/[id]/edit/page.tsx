"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RepeatFields } from "@/components/activity/RepeatFields";
import { patternToRepeat, type RepeatOption } from "@/lib/recurrence";
import { AppShell } from "@/components/layout/AppShell";
import type { DraftPin } from "@/components/map/PinEditorMap";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { activityPath } from "@/lib/data";
import type { Activity } from "@/lib/types";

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

function toLocalInput(iso?: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (!Number.isFinite(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function EditActivityPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;

  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [viewPath, setViewPath] = useState(`/activities/${id}`);
  const [name, setName] = useState("");
  const [keywords, setKeywords] = useState("");
  const [suitableForText, setSuitableForText] = useState("");
  const [description, setDescription] = useState("");
  const [priceText, setPriceText] = useState("");
  const [sourceUrl, setSourceUrl] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [repeat, setRepeat] = useState<RepeatOption>("none");
  const [repeatUntil, setRepeatUntil] = useState("");
  const [pins, setPins] = useState<DraftPin[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const res = await fetch(`/api/activities/${encodeURIComponent(id)}`);
        if (res.status === 404 || res.status === 403) {
          if (!cancelled) setForbidden(true);
          return;
        }
        const data = (await res.json()) as { activity?: Activity; error?: string };
        if (!res.ok || !data.activity) {
          if (!cancelled) setForbidden(true);
          return;
        }
        const a = data.activity;
        if (cancelled) return;
        setViewPath(activityPath(a));
        setName(a.name);
        setKeywords(a.keywords.join(", "));
        setSuitableForText(a.suitableForText ?? "");
        setDescription(a.description ?? "");
        setPriceText(a.priceText ?? "");
        setSourceUrl(
          a.links.find((l) => l.type === "event_website")?.url ?? "",
        );
        setStartsAt(toLocalInput(a.occurrences[0]?.startsAt));
        setEndsAt(toLocalInput(a.occurrences[0]?.endsAt));
        setRepeat(patternToRepeat(a.recurrence));
        setRepeatUntil(a.recurrenceEndsOn ?? "");
        setPins(
          a.places.map((p, i) => ({
            id: p.id || `pin-${i}`,
            label: p.name,
            description: p.note ?? "",
            lat: p.lat,
            lng: p.lng,
          })),
        );
      } catch {
        if (!cancelled) setForbidden(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    if (!name.trim()) {
      setError("Enter an activity name.");
      return;
    }
    if (pins.length === 0) {
      setError("Keep at least one map pin.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/activities/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name,
          keywords: keywords
            .split(",")
            .map((k) => k.trim())
            .filter(Boolean),
          suitableForText: suitableForText || undefined,
          description,
          priceText,
          sourceUrl,
          startsAt: startsAt ? new Date(startsAt).toISOString() : null,
          endsAt: endsAt ? new Date(endsAt).toISOString() : null,
          repeat,
          repeatUntil: repeatUntil || undefined,
          pins: pins.map((p) => ({
            label: p.label,
            description: p.description,
            lat: p.lat,
            lng: p.lng,
            placeId: p.placeId,
          })),
        }),
      });
      const data = (await res.json()) as {
        activity?: Activity;
        error?: string;
      };
      if (!res.ok || !data.activity) {
        setError(data.error ?? "Could not save changes.");
        return;
      }
      setMessage("Saved.");
      router.refresh();
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <AppShell>
        <p className="text-sm text-[#5A6A6B]">Loading activity…</p>
      </AppShell>
    );
  }

  if (forbidden) {
    return (
      <AppShell>
        <div className="mx-auto max-w-lg space-y-4">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Cannot edit
          </h1>
          <p className="text-sm text-[#5A6A6B]">
            Sign in as the poster to edit this activity, or it may not exist.
          </p>
          <Link href="/account" className="text-sm font-semibold text-[#167C80]">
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
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Edit activity
          </h1>
        </header>

        <form onSubmit={(e) => void onSave(e)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Activity name</Label>
            <Input
              id="name"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-11 rounded-xl"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="starts">Starts</Label>
              <Input
                id="starts"
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ends">Ends</Label>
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
            <Label htmlFor="description">Description</Label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              maxLength={2000}
              className="w-full rounded-xl border border-input bg-transparent px-2.5 py-2 text-sm outline-none focus-visible:border-[#167C80] focus-visible:ring-3 focus-visible:ring-[#167C80]/25"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="price">Price</Label>
            <Input
              id="price"
              value={priceText}
              onChange={(e) => setPriceText(e.target.value)}
              className="h-11 rounded-xl"
              placeholder="e.g. Free · £3 adults"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="source">Source link</Label>
            <Input
              id="source"
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              className="h-11 rounded-xl"
              placeholder="https://…"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="keywords">Highlights</Label>
            <Input
              id="keywords"
              value={keywords}
              onChange={(e) => setKeywords(e.target.value)}
              className="h-11 rounded-xl"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="suitable">Suitable for</Label>
            <Input
              id="suitable"
              value={suitableForText}
              onChange={(e) => setSuitableForText(e.target.value)}
              className="h-11 rounded-xl"
            />
          </div>

          <section className="space-y-2">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
              Map pins / location
            </h2>
            <PinEditorMap pins={pins} onChange={setPins} />
          </section>

          {error && (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          )}
          {message && (
            <p className="text-sm text-[#167C80]" role="status">
              {message}
            </p>
          )}

          <div className="flex flex-wrap gap-2">
            <Button
              type="submit"
              disabled={busy}
              className="bg-[#167C80] hover:bg-[#126568]"
            >
              {busy ? "Saving…" : "Save changes"}
            </Button>
            <Link
              href={viewPath}
              className="inline-flex h-8 items-center rounded-lg border border-[#D7E4E5] px-2.5 text-sm font-medium hover:bg-[#F0F7F7]"
            >
              View page
            </Link>
          </div>
        </form>
      </div>
    </AppShell>
  );
}
