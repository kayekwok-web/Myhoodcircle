"use client";

import { useState } from "react";
import { Logo } from "@/components/brand/Logo";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function SharePage() {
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
      <div className="space-y-5">
        <Logo />
        <header>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Suggest an Activity
          </h1>
          <p className="mt-2 text-sm text-[#5A6A6B]">
            Tell MHC about something nearby. We will try to find the real
            organiser — you cannot post as someone else.
          </p>
        </header>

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
          <form onSubmit={onSubmit} className="space-y-4 rounded-2xl border border-[#E3EEEE] bg-white p-4">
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
              className="w-full bg-[#167C80] hover:bg-[#126568]"
            >
              Send suggestion
            </Button>
          </form>
        )}
      </div>
    </AppShell>
  );
}
