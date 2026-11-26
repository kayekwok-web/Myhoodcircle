"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AVATAR_MAX_BYTES, AVATAR_TYPES } from "@/lib/avatar";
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
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  function apply(p: Profile) {
    setName(p.displayName);
    setBio(p.bio);
    setLanguage(p.language);
    setAvatarUrl(p.avatarUrl);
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

  async function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setPhotoError(null);
    if (!(AVATAR_TYPES as readonly string[]).includes(file.type)) {
      setPhotoError("Use a PNG, JPEG or WebP image.");
      return;
    }
    if (file.size > AVATAR_MAX_BYTES) {
      setPhotoError("That image is too large. The limit is 2 MB.");
      return;
    }
    setPhotoBusy(true);
    try {
      const form = new FormData();
      form.set("file", file);
      const res = await fetch("/api/profile/avatar", { method: "POST", body: form });
      const data = (await res.json()) as { avatarUrl?: string; error?: string };
      if (!res.ok || !data.avatarUrl) {
        setPhotoError(data.error ?? "Could not upload the photo.");
        return;
      }
      setAvatarUrl(data.avatarUrl);
    } catch {
      setPhotoError("Could not reach the server.");
    } finally {
      setPhotoBusy(false);
    }
  }

  async function onRemovePhoto() {
    setPhotoBusy(true);
    setPhotoError(null);
    try {
      const res = await fetch("/api/profile/avatar", { method: "DELETE" });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setPhotoError(data.error ?? "Could not remove the photo.");
        return;
      }
      setAvatarUrl(null);
    } catch {
      setPhotoError("Could not reach the server.");
    } finally {
      setPhotoBusy(false);
    }
  }

  return (
    <section
      aria-label="Profile"
      className="space-y-4 rounded-2xl border border-[#E3EEEE] bg-white p-4"
    >
      <div>
        <h2 className="font-semibold text-[#14383A]">Profile</h2>
        <p className="text-xs text-[#5A6A6B]">
          Your photo and bio show on your organiser page once you publish a coupon.
        </p>
      </div>

      {!loaded ? (
        <p className="text-sm text-[#5A6A6B]">Loading…</p>
      ) : (
        <>
          <div className="flex items-center gap-4">
            <Avatar name={name} src={avatarUrl} size={80} />
            <div className="min-w-0 space-y-2">
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  disabled={photoBusy}
                  onClick={() => fileRef.current?.click()}
                >
                  {photoBusy ? "Working…" : avatarUrl ? "Change photo" : "Upload photo"}
                </Button>
                {avatarUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    className="h-11"
                    disabled={photoBusy}
                    onClick={() => void onRemovePhoto()}
                  >
                    Remove
                  </Button>
                )}
              </div>
              <p className="text-xs text-[#5A6A6B]">PNG, JPEG or WebP, up to 2 MB.</p>
              <input
                ref={fileRef}
                type="file"
                accept={AVATAR_TYPES.join(",")}
                className="sr-only"
                aria-label="Photo file"
                onChange={(e) => void onPickFile(e)}
              />
            </div>
          </div>
          {photoError && (
            <p className="text-sm text-red-600" role="alert">
              {photoError}
            </p>
          )}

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
