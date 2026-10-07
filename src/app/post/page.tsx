"use client";

import { useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function PostPage() {
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Please add an activity name.");
      return;
    }
    setSubmitted(true);
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-xl space-y-5">
        <header>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Post
          </h1>
          <p className="mt-2 text-sm text-[#5A6A6B]">
            Suggest an activity MHC should know about, or manage listings for
            organisations you are linked to. You cannot pretend to be someone
            else’s organiser.
          </p>
        </header>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
            Suggest an Activity
          </h2>

          {submitted ? (
            <div className="rounded-2xl border border-[#B7D9DA] bg-[#E8F4F4] p-5">
              <p className="font-[family-name:var(--font-display)] text-lg font-bold text-[#14383A]">
                Thanks — suggestion received
              </p>
              <p className="mt-2 text-sm text-[#4A5C5D]">
                MHC will identify the organiser for{" "}
                <strong>{name.trim()}</strong>
                {url.trim() ? " using the source you shared" : ""}. Muse never
                publishes automatically.
              </p>
              <Button
                className="mt-4 bg-[#167C80] hover:bg-[#126568]"
                onClick={() => {
                  setSubmitted(false);
                  setName("");
                  setUrl("");
                }}
              >
                Suggest another
              </Button>
            </div>
          ) : (
            <form
              onSubmit={onSubmit}
              className="space-y-4 rounded-2xl border border-[#E3EEEE] bg-white p-4"
            >
              <div className="space-y-2">
                <Label htmlFor="activity-name">Activity name</Label>
                <Input
                  id="activity-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Village Christmas Fair"
                  className="h-11 rounded-xl"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="source-url">Source URL (optional)</Label>
                <Input
                  id="source-url"
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://…"
                  className="h-11 rounded-xl"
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
                Send suggestion
              </Button>
            </form>
          )}
        </section>

        <section className="rounded-2xl border border-dashed border-[#C9DADB] bg-white/70 p-4">
          <h2 className="font-semibold text-[#14383A]">
            Organisation posting
          </h2>
          <p className="mt-1 text-sm text-[#5A6A6B]">
            Sign in via Account to post as an organisation you manage. Backend
            linking is pending — management links still work for low-friction
            edits.
          </p>
        </section>
      </div>
    </AppShell>
  );
}
