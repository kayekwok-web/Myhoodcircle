"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { AddOrganiserProfileForm } from "@/components/organiser/AddOrganiserProfileForm";
import { rememberPostingAs } from "@/components/organiser/PostingAsSelect";

const RETURN_PATH = "/activities/new";

/** Standalone page to add an organiser profile (same fields as the old dialog). */
export default function NewOrganiserProfilePage() {
  const router = useRouter();
  const [auth, setAuth] = useState<"loading" | "in" | "out">("loading");

  useEffect(() => {
    void fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data: { user: { id: string } | null }) => {
        if (!data.user) {
          setAuth("out");
          router.replace("/account");
          return;
        }
        setAuth("in");
      })
      .catch(() => {
        setAuth("out");
        router.replace("/account");
      });
  }, [router]);

  return (
    <AppShell>
      <div className="mx-auto max-w-lg space-y-6">
        <header className="space-y-2">
          <p className="text-sm">
            <Link href={RETURN_PATH} className="font-semibold text-[#167C80] underline">
              Back to create an activity
            </Link>
          </p>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Add an organiser profile
          </h1>
          <p className="text-sm text-[#5A6A6B]">
            Post as a council, business, charity, group or performer. You can have up to 10.
          </p>
        </header>

        {auth === "loading" ? (
          <p className="text-sm text-[#5A6A6B]">Loading…</p>
        ) : auth === "in" ? (
          <div className="rounded-2xl border border-[#E3EEEE] bg-white p-4">
            <AddOrganiserProfileForm
              onSuccess={(profile) => {
                rememberPostingAs(profile.id);
                router.push(RETURN_PATH);
              }}
              onCancel={() => router.push(RETURN_PATH)}
            />
          </div>
        ) : null}
      </div>
    </AppShell>
  );
}
