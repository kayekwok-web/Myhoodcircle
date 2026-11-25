"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";

type Note = {
  id: string;
  activityId: string;
  activitySlug: string;
  activityName: string;
  summary: string;
  readAt: string | null;
  createdAt: string;
};

export default function NotificationsPage() {
  const [notes, setNotes] = useState<Note[] | null>(null);
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const me = await fetch("/api/auth/me").then((r) => r.json());
      if (!me.user) {
        setSignedIn(false);
        setNotes([]);
        return;
      }
      setSignedIn(true);
      const data = await fetch("/api/notifications").then((r) => r.json());
      setNotes((data.notifications as Note[]) ?? []);
    } catch {
      setError("Could not load updates.");
      setNotes([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function markAllRead() {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ all: true }),
    });
    void load();
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-2xl space-y-5">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
              Updates
            </h1>
            <p className="mt-2 text-sm text-[#5A6A6B]">
              When you like an activity, you get an in-app note if the organiser
              changes time, place, pins, price, description or source links.
            </p>
          </div>
          {signedIn && notes && notes.some((n) => !n.readAt) && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void markAllRead()}
            >
              Mark all read
            </Button>
          )}
        </header>

        {signedIn === false && (
          <div className="rounded-2xl border border-dashed border-[#C9DADB] bg-white/70 px-4 py-10 text-center">
            <p className="font-semibold text-[#14383A]">Sign in to subscribe</p>
            <p className="mt-2 text-sm text-[#5A6A6B]">
              Hearts save locally for everyone. Sign in so likes also subscribe
              you to organiser updates.
            </p>
            <Link
              href="/account"
              className="mt-4 inline-flex h-9 items-center rounded-lg bg-[#167C80] px-3 text-sm font-semibold text-white"
            >
              Go to Account
            </Link>
          </div>
        )}

        {error && (
          <p className="text-sm text-red-700" role="alert">
            {error}
          </p>
        )}

        {signedIn && notes === null && (
          <p className="text-sm text-[#5A6A6B]">Loading updates…</p>
        )}

        {signedIn && notes && notes.length === 0 && (
          <div className="rounded-2xl border border-dashed border-[#C9DADB] bg-white/70 px-4 py-10 text-center text-sm text-[#5A6A6B]">
            No updates yet. Like an activity to hear when it changes.
          </div>
        )}

        {signedIn && notes && notes.length > 0 && (
          <ul className="space-y-2">
            {notes.map((note) => (
              <li key={note.id}>
                <Link
                  href={`/activities/${note.activitySlug || note.activityId}`}
                  className={`block rounded-2xl border px-4 py-3 transition hover:border-[#167C80]/40 ${
                    note.readAt
                      ? "border-[#E3EEEE] bg-white/80"
                      : "border-[#167C80]/30 bg-[#E8F4F4]/60"
                  }`}
                  onClick={() => {
                    void fetch("/api/notifications", {
                      method: "PATCH",
                      headers: { "content-type": "application/json" },
                      body: JSON.stringify({ ids: [note.id] }),
                    });
                  }}
                >
                  <p className="font-semibold text-[#14383A]">
                    {note.activityName}
                  </p>
                  <p className="mt-0.5 text-sm text-[#4A5C5D]">{note.summary}</p>
                  <p className="mt-1 text-xs text-[#6B7C7D]">
                    {new Date(note.createdAt).toLocaleString("en-GB", {
                      timeZone: "Europe/London",
                    })}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
