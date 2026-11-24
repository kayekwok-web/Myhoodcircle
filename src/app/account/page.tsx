"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type AccountUser = {
  id: string;
  email: string;
  displayName: string;
  postcode: string | null;
  role: "user" | "organiser";
  orgDomain: string | null;
  orgVerified: boolean;
};

export default function AccountPage() {
  const [mode, setMode] = useState<"signin" | "register">("signin");
  const [asOrganiser, setAsOrganiser] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [postcode, setPostcode] = useState("");
  const [user, setUser] = useState<AccountUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data: { user: AccountUser | null }) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const endpoint =
        mode === "signin" ? "/api/auth/login" : "/api/auth/register";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          displayName,
          postcode: postcode || undefined,
          asOrganiser: mode === "register" ? asOrganiser : undefined,
        }),
      });
      const data = (await res.json()) as {
        user?: AccountUser;
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
        return;
      }
      setUser(data.user ?? null);
      setMessage(data.message ?? "Signed in.");
      setPassword("");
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
            Email and password — quick for everyone. Organisers use a work email
            so their domain can be shown as verified.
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
            <p className="text-sm">
              Role:{" "}
              <strong>
                {user.role === "organiser" ? "Organiser" : "User"}
              </strong>
            </p>
            {user.orgVerified && user.orgDomain && (
              <p className="rounded-xl bg-[#E8F4F4] px-3 py-2 text-sm text-[#167C80]">
                Verified member of <strong>{user.orgDomain}</strong>
              </p>
            )}
            {user.role === "organiser" && (
              <Link
                href="/activities/new"
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#167C80] px-4 text-sm font-medium text-white hover:bg-[#126568]"
              >
                Create an activity
              </Link>
            )}
            <Button type="button" variant="outline" onClick={() => void onLogout()}>
              Sign out
            </Button>
          </section>
        ) : (
          <>
            <div className="flex gap-2">
              <button
                type="button"
                className={
                  mode === "signin"
                    ? "min-h-11 rounded-full bg-[#167C80] px-4 text-sm font-semibold text-white"
                    : "min-h-11 rounded-full border border-[#D7E4E5] px-4 text-sm font-semibold"
                }
                onClick={() => setMode("signin")}
              >
                Sign in
              </button>
              <button
                type="button"
                className={
                  mode === "register"
                    ? "min-h-11 rounded-full bg-[#167C80] px-4 text-sm font-semibold text-white"
                    : "min-h-11 rounded-full border border-[#D7E4E5] px-4 text-sm font-semibold"
                }
                onClick={() => setMode("register")}
              >
                Create account
              </button>
            </div>

            <form
              onSubmit={(e) => void onSubmit(e)}
              className="space-y-4 rounded-2xl border border-[#E3EEEE] bg-white p-4"
            >
              {mode === "register" && (
                <>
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
                  <label className="flex items-start gap-3 rounded-xl border border-[#E3EEEE] p-3 text-sm">
                    <input
                      type="checkbox"
                      className="mt-1 size-4"
                      checked={asOrganiser}
                      onChange={(e) => setAsOrganiser(e.target.checked)}
                    />
                    <span>
                      <strong>I am an organiser</strong>
                      <br />
                      Use a work email. Your email domain (for example{" "}
                      <code>council.gov.uk</code>) is shown as a verified
                      organisation membership — no heavy identity checks.
                    </span>
                  </label>
                </>
              )}

              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    asOrganiser ? "you@organisation.gov.uk" : "you@example.com"
                  }
                  className="h-11 rounded-xl"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete={
                    mode === "signin" ? "current-password" : "new-password"
                  }
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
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
                {busy
                  ? "Please wait…"
                  : mode === "signin"
                    ? "Sign in"
                    : "Create account"}
              </Button>
            </form>
          </>
        )}
      </div>
    </AppShell>
  );
}
