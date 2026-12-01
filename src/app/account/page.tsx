"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { DeleteAccountSection } from "@/components/account/DeleteAccountSection";
import { NotificationsSection } from "@/components/account/NotificationsSection";
import { OrganiserProfilesSection } from "@/components/account/OrganiserProfilesSection";
import { SavedPinsSection } from "@/components/account/SavedPinsSection";
import { ProfileSection } from "@/components/account/ProfileSection";
import { HiddenList } from "@/components/hide/HiddenList";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useHides } from "@/store/hides";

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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [postcode, setPostcode] = useState("");
  const [user, setUser] = useState<AccountUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    void fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data: { user: AccountUser | null }) => setUser(data.user))
      .catch(() => setUser(null))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const reason = new URLSearchParams(window.location.search).get("google");
    if (!reason) return;
    const messages: Record<string, string> = {
      denied: "Google sign-in was cancelled.",
      state: "Google sign-in expired. Please try again.",
      unverified: "Google did not confirm this email address.",
      unconfigured: "Google sign-in is not set up yet.",
      failed: "Could not sign in with Google.",
    };
    setError(messages[reason] ?? messages.failed);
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
        body: JSON.stringify({ email, password }),
      });
      const loginData = (await loginRes.json()) as AuthResponse;
      if (loginRes.ok && loginData.user) {
        setUser(loginData.user);
        void useHides.getState().load();
        setMessage("Signed in.");
        setPassword("");
        return;
      }

      const registerRes = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email,
          password,
          displayName,
          postcode: postcode || undefined,
        }),
      });
      const registerData = (await registerRes.json()) as AuthResponse;
      if (registerRes.ok && registerData.user) {
        setUser(registerData.user);
        void useHides.getState().load();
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

  async function onChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordBusy(true);
    setPasswordError(null);
    setPasswordMessage(null);
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setPasswordError(data.error ?? "Could not change the password.");
        return;
      }
      setPasswordMessage(data.message ?? "Password changed.");
      setCurrentPassword("");
      setNewPassword("");
    } catch {
      setPasswordError("Could not reach the server.");
    } finally {
      setPasswordBusy(false);
    }
  }

  function onDeleted() {
    setUser(null);
    setMessage("Your account has been deleted.");
  }

  async function onLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    setUser(null);
    void useHides.getState().load();
    setMessage("Signed out.");
  }

  return (
    <AppShell>
      <div className="mx-auto max-w-xl space-y-6">
        <header>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Account
          </h1>
        </header>

        {loading ? (
          <p className="text-sm text-[#5A6A6B]">Loading account…</p>
        ) : user ? (
          <div className="space-y-4">
            <ProfileSection />

            <NotificationsSection />

            <OrganiserProfilesSection />

            <SavedPinsSection />

            <section
              aria-label="Hidden"
              className="space-y-3 rounded-2xl border border-[#E3EEEE] bg-white p-4"
            >
              <div>
                <h2 className="font-semibold text-[#14383A]">Hidden</h2>
                <p className="text-xs text-[#5A6A6B]">
                  Things you&rsquo;ve hidden. Only you can see this list.
                </p>
              </div>
              <HiddenList />
            </section>

            <section
              aria-label="Email"
              className="space-y-1 rounded-2xl border border-[#E3EEEE] bg-white p-4"
            >
              <p className="text-sm text-[#5A6A6B]">Signed in as</p>
              <p className="font-semibold break-all text-[#14383A]">{user.email}</p>
            </section>

            <section
              aria-label="Change password"
              className="rounded-2xl border border-[#E3EEEE] bg-white p-4"
            >
              <h2 className="font-semibold text-[#14383A]">Change password</h2>
              <form onSubmit={(e) => void onChangePassword(e)} className="mt-3 space-y-3">
                <div className="space-y-2">
                  <Label htmlFor="current-password">Current password</Label>
                  <Input
                    id="current-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="h-11 rounded-xl"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new-password">New password</Label>
                  <Input
                    id="new-password"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="h-11 rounded-xl"
                  />
                  <p className="text-xs text-[#5A6A6B]">At least 8 characters.</p>
                </div>
                {passwordError && (
                  <p className="text-sm text-red-600" role="alert">
                    {passwordError}
                  </p>
                )}
                {passwordMessage && (
                  <p className="text-sm text-[#167C80]" role="status">
                    {passwordMessage}
                  </p>
                )}
                <Button
                  type="submit"
                  disabled={passwordBusy}
                  className="h-11 bg-[#167C80] hover:bg-[#126568]"
                >
                  {passwordBusy ? "Saving…" : "Change password"}
                </Button>
              </form>
            </section>

            {message && (
              <p className="text-sm text-[#167C80]" role="status">
                {message}
              </p>
            )}
            <Button type="button" variant="outline" onClick={() => void onLogout()}>
              Sign out
            </Button>
            <DeleteAccountSection onDeleted={onDeleted} />
          </div>
        ) : (
          <div className="space-y-4 rounded-2xl border border-[#E3EEEE] bg-white p-4">
            <p className="text-xs leading-5 text-[#5A6A6B]">
              By continuing, you agree to the{" "}
              <Link href="/terms" className="font-semibold text-[#167C80] underline">
                Terms
              </Link>{" "}
              and the{" "}
              <Link href="/privacy" className="font-semibold text-[#167C80] underline">
                Privacy
              </Link>
              .
            </p>
            <a
              href="/api/auth/google"
              className="flex h-11 w-full items-center justify-center rounded-xl border border-[#E3EEEE] bg-white px-4 text-sm font-semibold text-[#14383A]"
            >
              Continue with Google
            </a>
            <p className="text-center text-xs text-[#5A6A6B]">or</p>
          <form
            onSubmit={(e) => void onSubmit(e)}
            className="space-y-4"
          >
            <p className="text-xs leading-5 text-[#5A6A6B]">
              Google sign-in uses the email Google has verified. Password sign-in uses the email you enter below.
            </p>
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 rounded-xl"
              />
            </div>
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
              <Label htmlFor="postcode">Postcode (optional)</Label>
              <Input
                id="postcode"
                value={postcode}
                onChange={(e) => setPostcode(e.target.value)}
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
              className="h-11 w-full bg-[#167C80] hover:bg-[#126568]"
            >
              {busy ? "Please wait…" : "Continue"}
            </Button>
          </form>
          </div>
        )}
      </div>
    </AppShell>
  );
}
