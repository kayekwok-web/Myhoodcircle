import type { SendAccess } from "@/lib/send-access";
import type { RepeatOption } from "@/lib/recurrence";

export type PosterIdentityKind = "personal" | "home_business" | "company";

export type FormPin = {
  label: string;
  description: string;
  lat: number;
  lng: number;
};

/** Everything the activity form edits. Never holds ids of other records. */
export type ActivityFormData = {
  name: string;
  posterIdentity: PosterIdentityKind;
  businessName: string;
  keywords: string;
  suitableForText: string;
  description: string;
  priceText: string;
  sourceUrl: string;
  ageMin: string;
  ageMax: string;
  /** ISO timestamps, or "" */
  startsAt: string;
  endsAt: string;
  repeat: RepeatOption;
  repeatUntil: string;
  sendAccess: SendAccess;
  couponId: string;
  pins: FormPin[];
};

export const EMPTY_ACTIVITY_FORM: ActivityFormData = {
  name: "",
  posterIdentity: "personal",
  businessName: "",
  keywords: "",
  suitableForText: "",
  description: "",
  priceText: "",
  sourceUrl: "",
  ageMin: "",
  ageMax: "",
  startsAt: "",
  endsAt: "",
  repeat: "none",
  repeatUntil: "",
  sendAccess: "none",
  couponId: "",
  pins: [],
};

export type CouponFormData = {
  title: string;
  merchantName: string;
  offer: string;
  validUntil: string;
  activityId: string;
};

export const EMPTY_COUPON_FORM: CouponFormData = {
  title: "",
  merchantName: "",
  offer: "",
  validUntil: "",
  activityId: "",
};

/** `<input type="datetime-local">` wants local wall time without a zone. */
export function isoToLocalInput(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const WEEK_DAYS = 7;

/**
 * Template for "Reuse": same details, but dates moved forward by whole weeks
 * so the weekday and time stay the same and the start is tomorrow or later.
 * Nothing that identifies the old record (id, slug, coupon link) is carried.
 */
export function reuseTemplate(
  form: ActivityFormData,
  now: Date = new Date(),
): { form: ActivityFormData; shifted: boolean } {
  const base: ActivityFormData = {
    ...form,
    couponId: "",
    repeatUntil: "",
    pins: form.pins.map((p) => ({ ...p })),
  };
  if (!form.startsAt) return { form: { ...base, startsAt: "", endsAt: "" }, shifted: false };

  const start = new Date(form.startsAt);
  if (Number.isNaN(start.getTime())) {
    return { form: { ...base, startsAt: "", endsAt: "" }, shifted: false };
  }
  const earliest = new Date(now);
  earliest.setDate(earliest.getDate() + 1);
  earliest.setHours(0, 0, 0, 0);

  let weeks = 0;
  const probe = new Date(start);
  while (probe < earliest && weeks < 520) {
    probe.setDate(probe.getDate() + WEEK_DAYS);
    weeks += 1;
  }
  const move = (iso: string) => {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    d.setDate(d.getDate() + weeks * WEEK_DAYS);
    return d.toISOString();
  };
  return {
    form: { ...base, startsAt: move(form.startsAt), endsAt: move(form.endsAt) },
    shifted: true,
  };
}

/** Request body for POST/PATCH /api/activities from the form's state. */
export function activityFormToBody(
  form: ActivityFormData,
  options: { draft: boolean; includeCoupon: boolean },
) {
  return {
    name: form.name,
    posterIdentity: form.posterIdentity,
    businessName:
      form.posterIdentity === "personal" ? undefined : form.businessName.trim(),
    keywords: form.keywords.split(",").map((k) => k.trim()).filter(Boolean),
    suitableForText: form.suitableForText || undefined,
    description: form.description || undefined,
    priceText: form.priceText || undefined,
    sourceUrl: form.sourceUrl.trim() || undefined,
    ageMin: form.ageMin === "" ? null : Number(form.ageMin),
    ageMax: form.ageMax === "" ? null : Number(form.ageMax),
    startsAt: form.startsAt || null,
    endsAt: form.endsAt || null,
    repeat: form.repeat,
    repeatUntil: form.repeatUntil || undefined,
    sendAccess: form.sendAccess,
    couponId: options.includeCoupon ? form.couponId || undefined : undefined,
    draft: options.draft,
    pins: form.pins.map((p) => ({
      label: p.label,
      description: p.description,
      lat: p.lat,
      lng: p.lng,
    })),
  };
}
