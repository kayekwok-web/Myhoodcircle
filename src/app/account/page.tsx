"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { activityPath } from "@/lib/data";
import type { Activity } from "@/lib/types";

type AccountUser = {
  id: string;
  email: string;
  displayName: string;
  postcode: string | null;
  role: "user" | "organiser";
  orgDomain: string | null;
  orgVerified: boolean;
};

type AuthResponse = {
  user?: AccountUser;
  error?: string;
  message?: string;
};

export default function AccountPage() {
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [postcode, setPostcode] = useState("");
  const [user, setUser] = useState<AccountUser | null>(null);
  const [mine, setMine] = useState<Activity[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/auth/me")
      .then((r) => r.json())
      .then(async (data: { user: AccountUser | null }) => {
        setUser(data.user);
        if (data.user) {
          const owned = await fetch("/api/activities/mine").then((r) =>
            r.json(),
          );
          setMine((owned.activities as Activity[]) ?? []);
        } else {
          setMine([]);
        }
      })
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const loginRes = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const loginData = (await loginRes.json()) as AuthResponse;
      if (loginRes.ok && loginData.user) {
        setUser(loginData.user);
        setMessage("Signed in.");
        setPassword("");
        return;
      }

      const registerRes = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          password,
          displayName,
          postcode: postcode || undefined,
        }),
      });
      const registerData = (await registerRes.json()) as AuthResponse;
      if (registerRes.ok && registerData.user) {
        setUser(registerData.user);
        setMessage(registerData.message ?? "Account created.");
        setPassword("");
        return;
      }

      setError(
        registerData.error ??
          loginData.error ??
          "Email or password is incorrect.",
      );
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  async function onLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    setMessage("Signed out.");
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-xl space-y-6">
        <header>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Account
          </h1>
          <p className="mt-2 text-sm text-[#5A6A6B]">
            Your MHC account uses the verified email on your Cursor sign-in.
            Anyone with an account can create activities — choose personal or
            business identity when you post.
          </p>
        </header>

        {loading ? (
          <p className="text-sm text-[#5A6A6B]">Loading account…</p>
        ) : user ? (
          <section className="space-y-4 rounded-2xl border border-[#E3EEEE] bg-white p-4">
            <p className="text-sm text-[#5A6A6B]">Signed in as</p>
            <p className="font-semibold text-[#14383A]">{user.email}</p>
            {user.displayName && (
              <p className="text-sm text-[#4A5C5D]">{user.displayName}</p>
            )}
            {user.postcode && (
              <p className="text-sm text-[#4A5C5D]">Postcode: {user.postcode}</p>
            )}
            <div className="flex flex-wrap gap-2">
              <Link
                href="/activities/new"
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#167C80] px-4 text-sm font-medium text-white hover:bg-[#126568]"
              >
                Create an activity
              </Link>
              <Link
                href="/notifications"
                className="inline-flex h-10 items-center justify-center rounded-lg border border-[#167C80] px-4 text-sm font-medium text-[#167C80] hover:bg-[#E8F4F4]"
              >
                Updates
              </Link>
            </div>
            {mine.length > 0 && (
              <div className="space-y-2 border-t border-[#E3EEEE] pt-4">
                <p className="text-sm font-semibold text-[#14383A]">
                  Your activities
                </p>
                <ul className="space-y-2">
                  {mine.map((activity) => (
                    <li
                      key={activity.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#F0F7F7] px-3 py-2 text-sm"
                    >
                      <Link
                        href={activityPath(activity)}
                        className="font-medium text-[#14383A] hover:text-[#167C80]"
                      >
                        {activity.name}
                      </Link>
                      <Link
                        href={`/activities/${activity.id}/edit`}
                        className="font-semibold text-[#167C80] hover:underline"
                      >
                        Edit
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {message && (
              <p className="text-sm text-[#167C80]" role="status">
                {message}
              </p>
            )}
            <Button type="button" variant="outline" onClick={() => void onLogout()}>
              Sign out
            </Button>
          </section>
        ) : (
          <form
            onSubmit={(e) => void onSubmit(e)}
            className="space-y-4 rounded-2xl border border-[#E3EEEE] bg-white p-4"
          >
            <p className="rounded-xl bg-[#E8F4F4] px-3 py-2 text-sm text-[#14383A]">
              Email comes from your Cursor account automatically — you only set
              a password for MHC.
            </p>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 rounded-xl"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="display-name">Name (optional)</Label>
              <Input
                id="display-name"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="postcode">Postal code (optional)</Label>
              <Input
                id="postcode"
                value={postcode}
                onChange={(e) => setPostcode(e.target.value)}
                placeholder="e.g. NR18 0PH"
                className="h-11 rounded-xl"
              />
            </div>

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

            <Button
              type="submit"
              disabled={busy}
              className="bg-[#167C80] hover:bg-[#126568]"
            >
              {busy ? "Please wait…" : "Continue"}
            </Button>
          </form>
        )}
      </div>
    </AppShell>
  );
}
