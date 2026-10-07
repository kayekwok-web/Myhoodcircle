"use client";

import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AccountPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-xl space-y-6">
        <header>
          <h1 className="font-[family-name:var(--font-display)] text-3xl font-bold text-[#14383A]">
            Account
          </h1>
          <p className="mt-2 text-sm text-[#5A6A6B]">
            Sign in to manage organisations, coupons, and saved useful items.
            Authentication backend is pending — this page shows the intended
            structure.
          </p>
        </header>

        <div className="rounded-xl border border-[#F5D9C8] bg-[#FFF8F3] px-4 py-3 text-sm text-[#6B4A35]">
          Backend integration pending. Google, Apple, and email sign-in are not
          connected yet.
        </div>

        <section className="space-y-3 rounded-2xl border border-[#E3EEEE] bg-white p-4">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-[#6B7C7D]">
            Sign in
          </h2>
          <div className="grid gap-2 sm:grid-cols-2">
            <Button
              type="button"
              variant="outline"
              disabled
              className="h-11 rounded-xl"
            >
              Continue with Google
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled
              className="h-11 rounded-xl"
            >
              Continue with Apple
            </Button>
          </div>

          <div className="relative py-2 text-center text-xs font-medium uppercase tracking-wide text-[#8A9A9B]">
            <span className="relative z-10 bg-white px-2">or email</span>
            <span className="absolute inset-x-0 top-1/2 border-t border-[#E3EEEE]" />
          </div>

          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
            }}
          >
            <div className="space-y-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                className="h-11 rounded-xl"
                disabled
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                className="h-11 rounded-xl"
                disabled
              />
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                disabled
                className="bg-[#167C80] hover:bg-[#126568]"
              >
                Sign in
              </Button>
              <button
                type="button"
                className="text-sm font-medium text-[#167C80] underline disabled:opacity-50"
                disabled
              >
                Forgot password
              </button>
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-[#E3EEEE] bg-white p-4">
          <h2 className="font-semibold text-[#14383A]">Create account</h2>
          <p className="mt-1 text-sm text-[#5A6A6B]">
            Same providers as sign in. Commercial coupon features will require an
            authenticated MHC account once backend auth is live.
          </p>
          <Button
            type="button"
            variant="outline"
            disabled
            className="mt-3 rounded-xl"
          >
            Create account
          </Button>
        </section>
      </div>
    </AppShell>
  );
}
