"use client";

import { useState } from "react";
import { EmailVerifier } from "@/components/organiser/EmailVerifier";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { emailDomainOf, isFreeWebmail } from "@/lib/webmail";
import {
  ORGANISER_KINDS,
  ORGANISER_KIND_LABELS,
  WEBMAIL_HELPER,
  type OrganiserProfile,
} from "@/lib/organiser-types";

const KINDS = ORGANISER_KINDS.filter((k) => k !== "myself");

/** Adds a profile, or edits `profile` when given (give the dialog a `key` per profile). */
export function AddOrganiserProfileDialog({
  open,
  onOpenChange,
  onCreated,
  profile,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (profile: OrganiserProfile) => void;
  profile?: OrganiserProfile;
}) {
  const editing = Boolean(profile);
  const isMyself = profile?.isDefault === true;
  const [kind, setKind] = useState<(typeof KINDS)[number]>(
    profile && profile.kind !== "myself" ? profile.kind : "community",
  );
  const [name, setName] = useState(profile?.organiserName ?? "");
  const [email, setEmail] = useState(profile?.email ?? "");
  const [verifiedEmail, setVerifiedEmail] = useState(profile?.verifiedAt ? profile.email : "");
  const [address, setAddress] = useState(profile?.defaultAddress ?? "");
  const [phone, setPhone] = useState(profile?.defaultPhone ?? "");
  const [website, setWebsite] = useState(profile?.defaultWebsite ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [hidePersonal, setHidePersonal] = useState(profile?.hidePersonalPart ?? true);
  const [hideEmail, setHideEmail] = useState(profile?.hideEmailFromPublic ?? false);

  const trimmed = email.trim().toLowerCase();
  const isGov = kind === "government" && !isMyself;
  const verified = verifiedEmail !== "" && verifiedEmail === trimmed;
  const webmail = trimmed.includes("@") && isFreeWebmail(trimmed);
  const alreadyVerified = Boolean(profile?.verifiedAt) && trimmed === profile?.email;

  async function save() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(profile ? `/api/organiser-profiles/${profile.id}` : "/api/organiser-profiles", {
        method: profile ? "PATCH" : "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          kind: isMyself ? "myself" : kind,
          organiserName: name,
          email: trimmed,
          hidePersonalPart: hidePersonal,
          hideEmailFromPublic: hideEmail,
          defaultAddress: address,
          defaultPhone: phone,
          defaultWebsite: website,
        }),
      });
      const data = (await res.json()) as { profile?: OrganiserProfile; error?: string };
      if (!res.ok || !data.profile) {
        setError(data.error ?? "Could not add the profile.");
        return;
      }
      onCreated(data.profile);
      if (!editing) {
        setName("");
        setEmail("");
        setVerifiedEmail("");
        setAddress("");
        setPhone("");
        setWebsite("");
      }
      onOpenChange(false);
    } catch {
      setError("Could not reach the server.");
    } finally {
      setBusy(false);
    }
  }

  const canSave = !busy && name.trim() !== "" && (!isGov || verified || alreadyVerified);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold leading-tight text-[#14383A]">
            {editing
              ? `Edit ${profile?.organiserName}`
              : "Add an organiser profile"}
          </DialogTitle>
          <DialogDescription>
            {editing
              ? "Changes apply to new activities. Existing ones keep showing this profile."
              : "Post as a council, business, charity, group or performer. You can have up to 10."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {!isMyself && (
            <div className="space-y-2">
              <Label htmlFor="org-kind">Type</Label>
              <select
                id="org-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as (typeof KINDS)[number])}
                className="mhc-select h-11 w-full rounded-xl border border-input bg-background px-3 text-base"
              >
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    {ORGANISER_KIND_LABELS[k]}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="space-y-2">
            <Label htmlFor="org-name">Organisation name</Label>
            <Input
              id="org-name"
              value={name}
              maxLength={120}
              onChange={(e) => setName(e.target.value)}
              className="h-11 rounded-xl"
            />
          </div>
          {isMyself && <p className="text-sm text-[#5A6A6B]">Email: {profile?.email} (your account email)</p>}

          <fieldset className="space-y-3 rounded-xl border border-[#E3EEEE] p-3">
            <legend className="px-1 text-sm font-medium">Organisation contact</legend>
            {isGov ? (
              <div className="space-y-2" data-testid="work-email-block">
                <EmailVerifier
                  idPrefix="org-email"
                  label="For register"
                  email={email}
                  onEmailChange={setEmail}
                  organiserName={name}
                  onVerified={setVerifiedEmail}
                />
                {(verified || alreadyVerified) && trimmed.includes("@") && (
                  <div className="space-y-1">
                    <p className="text-sm font-medium text-[#167C80]">
                      Verified · {hidePersonal ? `@${emailDomainOf(trimmed)}` : trimmed}
                    </p>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="size-4 accent-[#167C80]"
                        checked={hidePersonal}
                        onChange={(e) => setHidePersonal(e.target.checked)}
                      />
                      Hide the personal part of my email
                    </label>
                    {webmail && <p className="text-xs text-[#5A6A6B]">{WEBMAIL_HELPER}</p>}
                  </div>
                )}
              </div>
            ) : (
              !isMyself && (
                <div className="space-y-2">
                  <Label htmlFor="org-contact-email">For register</Label>
                  <Input
                    id="org-contact-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="h-11 rounded-xl"
                  />
                  <p className="text-sm text-[#5A6A6B]">Not verified</p>
                </div>
              )
            )}
            {!isMyself && (
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  className="size-4 accent-[#167C80]"
                  checked={hideEmail}
                  onChange={(e) => setHideEmail(e.target.checked)}
                />
                Hide from public
              </label>
            )}
            <div className="space-y-2">
              <Label htmlFor="org-address">Address</Label>
              <Input id="org-address" value={address} onChange={(e) => setAddress(e.target.value)} className="h-11 rounded-xl" />
            </div>
            <div className="space-y-2">
              <Label htmlFor="org-website">Website</Label>
              <Input
                id="org-website"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                className="h-11 rounded-xl"
                placeholder="https://"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="org-phone">Phone</Label>
              <Input id="org-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-11 rounded-xl" />
            </div>
          </fieldset>
          {error && (
            <p className="text-sm text-red-600" role="alert">
              {error}
            </p>
          )}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              className="bg-[#167C80] hover:bg-[#126568]"
              disabled={!canSave}
              onClick={() => void save()}
            >
              {busy ? "Saving…" : editing ? "Save" : "Add profile"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
