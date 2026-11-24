"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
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

type Me = {
  role: string;
  orgVerified: boolean;
  orgDomain: string | null;
  displayName: string;
};

export default function CreateActivityPage() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null | undefined>(undefined);
  const [step, setStep] = useState<"details" | "map">("details");
  const [name, setName] = useState("");
  const [organisationName, setOrganisationName] = useState("");
  const [keywords, setKeywords] = useState("");
  const [suitableForText, setSuitableForText] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [pins, setPins] = useState<DraftPin[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data: { user: Me | null }) => {
        setMe(data.user);
        if (data.user?.orgDomain) {
          setOrganisationName(data.user.orgDomain);
        } else if (data.user?.displayName) {
          setOrganisationName(data.user.displayName);
        }
      })
      .catch(() => setMe(null));
  }, []);

  function onDetailsContinue(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Enter an activity name to continue.");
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
          keywords: keywords
            .split(",")
            .map((k) => k.trim())
            .filter(Boolean),
          suitableForText: suitableForText || undefined,
          startsAt: startsAt ? new Date(startsAt).toISOString() : null,
          endsAt: endsAt ? new Date(endsAt).toISOString() : null,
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
        <p className="text-sm text-[#5A6A6B]">Checking organiser access…</p>
      </AppShell>
    );
  }

  if (!me || me.role !== "organiser" || !me.orgVerified) {
    return (
      <AppShell>
        <div className="mx-auto max-w-lg space-y-4">
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Organisers only
          </h1>
          <p className="text-sm text-[#5A6A6B]">
            Sign in with a work email organiser account to create activities and
            drop map pins.
          </p>
          <Link
            href="/account"
            className="inline-flex h-10 items-center rounded-lg bg-[#167C80] px-4 text-sm font-semibold text-white"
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
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Create activity
          </h1>
          <p className="text-sm text-[#5A6A6B]">
            Verified member of <strong>{me.orgDomain}</strong>.{" "}
            {step === "details"
              ? "Add the basics, then continue to drop map pins."
              : "Drop as many pins as you need — car parks, entrances, trail trees, landmarks."}
          </p>
          <p className="text-sm font-semibold text-[#167C80]">
            Step {step === "details" ? "1 of 2 — Details" : "2 of 2 — Map pins"}
          </p>
        </header>

        {step === "details" ? (
          <form
            onSubmit={onDetailsContinue}
            className="space-y-4"
          >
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

            <div className="space-y-2">
              <Label htmlFor="org-name">Organisation</Label>
              <Input
                id="org-name"
                readOnly
                value={organisationName || me.orgDomain || ""}
                className="h-11 rounded-xl bg-[#F0F7F7]"
                aria-describedby="org-name-hint"
              />
              <p id="org-name-hint" className="text-xs text-[#5A6A6B]">
                Locked to your verified email domain — it cannot be changed.
              </p>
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

            {error && (
              <p className="text-sm text-red-600" role="alert">
                {error}
              </p>
            )}

            <Button
              type="submit"
              className="bg-[#167C80] hover:bg-[#126568]"
            >
              Continue to map pins
            </Button>
          </form>
        ) : (
          <form onSubmit={(e) => void onPublish(e)} className="space-y-4">
            <p className="rounded-xl bg-[#E8F4F4] px-3 py-2 text-sm text-[#14383A]">
              <strong>{name.trim()}</strong>
              {organisationName.trim()
                ? ` · ${organisationName.trim()}`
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
