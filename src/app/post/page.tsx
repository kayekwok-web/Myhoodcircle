"use client";

import Link from "next/link";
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
      setError("Please add a coupon name.");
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
            Create an activity with map pins, or share a coupon from a local
            merchant.
          </p>
        </header>

        <section className="rounded-2xl border border-[#E3EEEE] bg-white p-4">
          <h2 className="font-semibold text-[#14383A]">Create an activity</h2>
          <p className="mt-1 text-sm text-[#5A6A6B]">
            Post under your personal name or a business identity, then drop map
            pins.
          </p>
          <Link
            href="/activities/new"
            className="mt-4 inline-flex h-10 items-center justify-center rounded-lg bg-[#167C80] px-4 text-sm font-medium text-white hover:bg-[#126568]"
          >
            Create an activity
          </Link>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
            Post a coupon
          </h2>

          {submitted ? (
            <div className="rounded-2xl border border-[#B7D9DA] bg-[#E8F4F4] p-5">
              <p className="font-[family-name:var(--font-display)] text-lg font-bold text-[#14383A]">
                Thanks — coupon received
              </p>
              <p className="mt-2 text-sm text-[#4A5C5D]">
                MHC will review <strong>{name.trim()}</strong>
                {url.trim() ? " using the source you shared" : ""}.
              </p>
              <Button
                className="mt-4 bg-[#167C80] hover:bg-[#126568]"
                onClick={() => {
                  setSubmitted(false);
                  setName("");
                  setUrl("");
                }}
              >
                Post another
              </Button>
            </div>
          ) : (
            <form
              onSubmit={onSubmit}
              className="space-y-4 rounded-2xl border border-[#E3EEEE] bg-white p-4"
            >
              <div className="space-y-2">
                <Label htmlFor="coupon-name">Coupon name</Label>
                <Input
                  id="coupon-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Hot chocolate £1"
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
                Send coupon
              </Button>
            </form>
          )}
        </section>
      </div>
    </AppShell>
  );
}
