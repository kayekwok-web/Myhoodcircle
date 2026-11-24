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

type AuthResponse = {
  user?: AccountUser;
  error?: string;
  message?: string;
};

export default function AccountPage() {
  const [asOrganiser, setAsOrganiser] = useState(false);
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
          asOrganiser,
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
            Organisers also need that email’s domain on the MHC approved list.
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
            {user.role === "organiser" && !user.orgVerified && (
              <p className="rounded-xl bg-[#FFF8F4] px-3 py-2 text-sm text-[#5A6A6B]">
                This organiser email is not on the approved domain list yet, so
                creating activities stays locked.
              </p>
            )}
            {user.role === "organiser" && user.orgVerified && (
              <Link
                href="/activities/new"
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#167C80] px-4 text-sm font-medium text-white hover:bg-[#126568]"
              >
                Create an activity
              </Link>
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
                Only works when your Cursor email domain is on the MHC approved
                list. Organisation name is locked to that domain.
              </span>
            </label>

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
