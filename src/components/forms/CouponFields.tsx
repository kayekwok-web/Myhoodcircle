"use client";

import { useState } from "react";
import { PostingAsSelect } from "@/components/organiser/PostingAsSelect";
import { EnglishDateInput } from "@/components/ui/english-date-time";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { type CouponFormData } from "@/lib/activity-form";
import { RECURRING_END_MAX } from "@/lib/activity-spec";
import type { OrganiserProfile } from "@/lib/organiser-types";

export type CouponActivityOption = {
  id: string;
  name: string;
  profileId: string | null;
};

const TITLE_MAX = 50;
const TERMS_MAX = 100;
const OTHER_TERMS_MAX = 2000;

/** Same checks the coupon page uses before it asks the server to save. */
export function couponFieldsError(value: CouponFormData, draft: boolean): string | null {
  const title = value.title.trim();
  const offer = value.offer.trim();
  const otherTerms = value.otherTerms.trim();
  if (!draft && (!title || !offer)) return "Add a coupon title and the offer.";
  if (draft && !title && !offer) return "Add something before saving a draft.";
  if (!draft && !value.validUntil.trim()) return "Add an expiry date.";
  if (value.validUntil && value.validUntil > RECURRING_END_MAX) {
    return "The expiry date cannot be after 31 Dec 2027.";
  }
  if (title.length > TITLE_MAX || offer.length > TERMS_MAX || otherTerms.length > OTHER_TERMS_MAX) {
    return "Text is too long.";
  }
  return null;
}

export function couponHasContent(value: CouponFormData): boolean {
  return Boolean(
    value.title.trim() || value.offer.trim() || value.otherTerms.trim() || value.validUntil.trim(),
  );
}

/** Activities for the selected Posting as profile. An empty profile id means Myself. */
export function activitiesForProfile(
  activities: CouponActivityOption[],
  profileId: string,
  profiles: OrganiserProfile[] | null,
): CouponActivityOption[] {
  const myself = profiles?.find((p) => p.isDefault);
  const selected = profileId || myself?.id || "";
  if (!selected) return [];
  return activities.filter((activity) => {
    if (activity.profileId === selected) return true;
    return Boolean(myself && selected === myself.id && !activity.profileId);
  });
}

/**
 * The coupon fields shared by Create a coupon and the activity form.
 * Create an activity hides Posting as and the activity search: that coupon is for the event being saved.
 */
export function CouponFields({
  idPrefix = "coupon",
  value,
  onChange,
  profiles,
  profileId,
  onProfileId,
  onProfileCreated,
  hidePostingAs = false,
  hideLinkedActivity = false,
  activities,
  activitiesLoading,
}: {
  idPrefix?: string;
  value: CouponFormData;
  onChange: (patch: Partial<CouponFormData>) => void;
  profiles: OrganiserProfile[] | null;
  profileId: string;
  onProfileId?: (profileId: string) => void;
  onProfileCreated?: (profile: OrganiserProfile) => void;
  hidePostingAs?: boolean;
  hideLinkedActivity?: boolean;
  activities: CouponActivityOption[];
  activitiesLoading: boolean;
}) {
  const [query, setQuery] = useState("");
  const visible = activitiesForProfile(activities, profileId, profiles);
  const selected = visible.find((activity) => activity.id === value.activityId) ?? activities.find((activity) => activity.id === value.activityId);
  const q = query.trim().toLowerCase();
  const matches = q ? visible.filter((activity) => activity.name.toLowerCase().includes(q)).slice(0, 8) : [];

  function selectProfile(id: string) {
    const picked = profiles?.find((profile) => profile.id === id);
    const next = picked?.isDefault ? "" : id;
    onProfileId?.(next);
    if (value.activityId && !activitiesForProfile(activities, next, profiles).some((activity) => activity.id === value.activityId)) {
      onChange({ activityId: "" });
    }
  }

  return (
    <div className="space-y-5">
      {!hidePostingAs && profiles && onProfileId && onProfileCreated && (
        <PostingAsSelect
          profiles={profiles}
          selectedId={profileId || profiles.find((profile) => profile.isDefault)?.id || ""}
          onSelect={selectProfile}
          onCreated={(profile) => {
            onProfileCreated(profile);
            onProfileId(profile.isDefault ? "" : profile.id);
          }}
        />
      )}

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <Label htmlFor={`${idPrefix}-title`}>Coupon title</Label>
          <span className="text-xs text-[#6B7C7D]">{value.title.length}/{TITLE_MAX}</span>
        </div>
        <Input
          id={`${idPrefix}-title`}
          maxLength={TITLE_MAX}
          value={value.title}
          onChange={(e) => onChange({ title: e.target.value })}
          className="h-11 rounded-xl"
          placeholder="e.g. Free drinks, Mingos"
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <Label htmlFor={`${idPrefix}-offer`}>Terms</Label>
          <span className="text-xs text-[#6B7C7D]">{value.offer.length}/{TERMS_MAX}</span>
        </div>
        <Input
          id={`${idPrefix}-offer`}
          maxLength={TERMS_MAX}
          value={value.offer}
          onChange={(e) => onChange({ offer: e.target.value })}
          className="h-11 rounded-xl"
          placeholder="e.g. If you order a main at lunch, you get a free drink."
        />
      </div>

      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <Label htmlFor={`${idPrefix}-other-terms`}>Other terms (optional)</Label>
          <span className="text-xs text-[#6B7C7D]">{value.otherTerms.length}/{OTHER_TERMS_MAX}</span>
        </div>
        <textarea
          id={`${idPrefix}-other-terms`}
          maxLength={OTHER_TERMS_MAX}
          rows={6}
          value={value.otherTerms}
          onChange={(e) => onChange({ otherTerms: e.target.value })}
          className="w-full rounded-xl border border-input bg-background px-3 py-2 text-base"
        />
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${idPrefix}-until`}>Valid until</Label>
        <EnglishDateInput
          id={`${idPrefix}-until`}
          aria-label="Expiry date"
          max={RECURRING_END_MAX}
          value={value.validUntil}
          onChange={(next) => onChange({ validUntil: next })}
        />
      </div>

      {!hideLinkedActivity && (
        <div className="space-y-2">
          <Label htmlFor={`${idPrefix}-activity`}>Coupon for an activity (optional)</Label>
          {selected && value.activityId && (
            <div className="flex items-center justify-between gap-3 rounded-xl bg-[#F0F7F7] px-3 py-2 text-sm text-[#14383A]">
              <span>{selected.name}</span>
              <button
                type="button"
                className="text-sm font-medium text-[#167C80] hover:underline"
                onClick={() => onChange({ activityId: "" })}
              >
                Remove
              </button>
            </div>
          )}
          <Input
            id={`${idPrefix}-activity`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-11 rounded-xl"
            placeholder={activitiesLoading ? "Loading activities…" : "Search activities"}
            disabled={activitiesLoading}
            role="combobox"
            aria-expanded={matches.length > 0}
            aria-autocomplete="list"
          />
          {q && matches.length > 0 && (
            <ul className="overflow-hidden rounded-xl border border-[#D7E4E5]" role="listbox">
              {matches.map((activity) => (
                <li key={activity.id}>
                  <button
                    type="button"
                    className="w-full px-3 py-2 text-left text-sm text-[#14383A] hover:bg-[#E8F4F4]"
                    onClick={() => {
                      onChange({ activityId: activity.id });
                      setQuery("");
                    }}
                  >
                    {activity.name}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {q && matches.length === 0 && (
            <p className="text-sm text-[#5A6A6B]">No matching activities.</p>
          )}
          {!activitiesLoading && !q && visible.length === 0 && (
            <p className="text-sm text-[#5A6A6B]">No activities for this profile yet.</p>
          )}
        </div>
      )}
    </div>
  );
}
