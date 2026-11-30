"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DEFAULT_LANGUAGE,
  MAX_BIO,
  MAX_DISPLAY_NAME,
  SUPPORTED_LANGUAGES,
} from "@/lib/profile-input";

type Profile = {
  email: string;
  displayName: string;
  bio: string;
  language: string;
  avatarUrl: string | null;
};

export function ProfileSection() {
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [language, setLanguage] = useState<string>(DEFAULT_LANGUAGE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function apply(p: Profile) {
    setName(p.displayName);
    setBio(p.bio);
    setLanguage(p.language);
  }

  useEffect(() => {
    void fetch("/api/profile")
      .then((r) => r.json())
      .then((d: { profile?: Profile }) => d.profile && apply(d.profile))
      .catch(() => setError("Could not load your profile."))
      .finally(() => setLoaded(true));
  }, []);

  async function onSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/profile", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ displayName: name, bio, language }),
      });
      const data = (await res.json()) as {
        profile?: Profile;
        error?: string;
        message?: string;
      };
      if (!res.ok || !data.profile) {
        setError(data.error ?? "Could not save your profile.");
        return;
      }
      apply(data.profile);
      setMessage(data.message ?? "Profile saved.");
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-label="Profile"
      className="space-y-4 rounded-2xl border border-[#E3EEEE] bg-white p-4"
    >
      <h2 className="font-semibold text-[#14383A]">Profile</h2>

      {!loaded ? (
        <p className="text-sm text-[#5A6A6B]">Loading…</p>
      ) : (
        <>
          <form onSubmit={(e) => void onSave(e)} className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="profile-name">Display name</Label>
              <Input
                id="profile-name"
                value={name}
                maxLength={MAX_DISPLAY_NAME}
                required
                onChange={(e) => setName(e.target.value)}
                className="h-11 rounded-xl"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-bio">Bio</Label>
              <textarea
                id="profile-bio"
                value={bio}
                maxLength={MAX_BIO}
                rows={4}
                onChange={(e) => setBio(e.target.value)}
                className="w-full rounded-xl border border-input bg-background px-3 py-2 text-base"
                placeholder="A line or two about you or your group."
              />
              <p className="text-xs text-[#5A6A6B]">
                {bio.length}/{MAX_BIO}. Plain text only.
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-language">Language</Label>
              <select
                id="profile-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="h-11 w-full rounded-xl border border-input bg-background px-3 text-base"
              >
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
              <p className="text-xs text-[#5A6A6B]">
                English is the only language available so far.
              </p>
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
            <Button type="submit" disabled={busy} className="h-11 bg-[#167C80] hover:bg-[#126568]">
              {busy ? "Saving…" : "Save profile"}
            </Button>
          </form>
        </>
      )}
    </section>
  );
}
