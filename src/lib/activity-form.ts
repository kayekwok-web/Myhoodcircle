import { EMPTY_CONTACT, type ContactForm, type PriceKind } from "./activity-spec.ts";
import type { RepeatOption } from "./recurrence.ts";
import type { SendAccess } from "./send-access.ts";
import type { PlaceType } from "./types.ts";

export type FormPin = {
  label: string;
  description: string;
  lat: number;
  lng: number;
  type: PlaceType;
};

/** Everything the activity form edits. Never holds ids of other records, except the organiser profile. */
export type ActivityFormData = {
  /** "" means the account's own "Myself" profile. */
  organiserProfileId: string;
  locationLabel: string;
  pins: FormPin[];
  name: string;
  categoryId: string;
  description: string;
  /** ISO timestamps, or "" */
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  repeat: RepeatOption;
  repeatWeekdays: number[];
  repeatUntil: string;
  repeatCount: string;
  skipDates: string[];
  ageTags: string[];
  sendAccess: SendAccess;
  wheelchair: string;
  facilities: string[];
  priceKind: PriceKind | "";
  priceAmount: string;
  priceFrom: boolean;
  bookingUrl: string;
  notes: string;
  contact: ContactForm;
  notifySavers: boolean;
  couponId: string;
  /** Carried through unedited from activities made before this form. */
  keywords: string;
  suitableForText: string;
  sourceUrl: string;
  priceText: string;
  ageMin: string;
  ageMax: string;
};

export const EMPTY_ACTIVITY_FORM: ActivityFormData = {
  organiserProfileId: "",
  locationLabel: "",
  pins: [],
  name: "",
  categoryId: "",
  description: "",
  startsAt: "",
  endsAt: "",
  allDay: false,
  repeat: "none",
  repeatWeekdays: [],
  repeatUntil: "",
  repeatCount: "",
  skipDates: [],
  ageTags: [],
  sendAccess: "none",
  wheelchair: "",
  facilities: [],
  priceKind: "",
  priceAmount: "",
  priceFrom: false,
  bookingUrl: "",
  notes: "",
  contact: { ...EMPTY_CONTACT },
  notifySavers: true,
  couponId: "",
  keywords: "",
  suitableForText: "",
  sourceUrl: "",
  priceText: "",
  ageMin: "",
  ageMax: "",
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

/**
 * Template for "Copy": every content field is carried over, dates included
 * (the organiser edits them in the form). Nothing that identifies the old
 * record is carried: no id, no slug, no coupon link, no co-organisers.
 * `organiserProfileId` is cleared so the copier picks their own "Posting as".
 */
export function reuseTemplate(form: ActivityFormData): { form: ActivityFormData } {
  return {
    form: {
      ...form,
      organiserProfileId: "",
      couponId: "",
      pins: form.pins.map((p) => ({ ...p })),
      contact: { ...form.contact },
      repeatWeekdays: [...form.repeatWeekdays],
      skipDates: [...form.skipDates],
      ageTags: [...form.ageTags],
      facilities: [...form.facilities],
    },
  };
}

/** Request body for POST/PATCH /api/activities from the form's state. */
export type ActivityRequestBody = ReturnType<typeof activityFormToBody>;

/** Body fields a co-organiser may change. Everything else keeps the owner's value. */
const CO_ORGANISER_FIELDS = [
  "description",
  "startsAt",
  "endsAt",
  "allDay",
  "repeat",
  "repeatWeekdays",
  "repeatUntil",
  "repeatCount",
  "skipDates",
  "locationLabel",
  "pins",
  "ageTags",
  "sendAccess",
  "wheelchair",
  "facilities",
  "notes",
  "contact",
  "notifySavers",
] as const satisfies ReadonlyArray<keyof ActivityRequestBody>;

/**
 * Applies a co-organiser's request to the stored activity: only content fields
 * are taken from `incoming`. Title, category, price, booking, organiser profile
 * and coupon link stay as the owner set them, and the publish state is unchanged.
 */
export function applyCoOrganiserEdit(
  existing: ActivityRequestBody,
  incoming: Partial<ActivityRequestBody>,
): ActivityRequestBody {
  const merged: Record<string, unknown> = { ...existing };
  for (const key of CO_ORGANISER_FIELDS) {
    if (key in incoming) merged[key] = incoming[key];
  }
  return merged as ActivityRequestBody;
}

/** Request body for POST/PATCH /api/activities from the form's state. */
export function activityFormToBody(
  form: ActivityFormData,
  options: { draft: boolean; includeCoupon: boolean },
) {
  return {
    organiserProfileId: form.organiserProfileId || undefined,
    name: form.name,
    categoryId: form.categoryId || undefined,
    description: form.description || undefined,
    notes: form.notes || undefined,
    locationLabel: form.locationLabel || undefined,
    startsAt: form.startsAt || null,
    endsAt: form.endsAt || null,
    allDay: form.allDay,
    repeat: form.repeat,
    repeatWeekdays: form.repeatWeekdays,
    repeatUntil: form.repeatUntil || undefined,
    repeatCount: form.repeatCount === "" ? null : Number(form.repeatCount),
    skipDates: form.skipDates,
    ageTags: form.ageTags,
    sendAccess: form.sendAccess,
    wheelchair: form.wheelchair,
    facilities: form.facilities,
    priceKind: form.priceKind,
    priceAmount: form.priceAmount,
    priceFrom: form.priceFrom,
    bookingUrl: form.bookingUrl.trim() || undefined,
    contact: form.contact,
    notifySavers: form.notifySavers,
    couponId: options.includeCoupon ? form.couponId || undefined : undefined,
    draft: options.draft,
    keywords: form.keywords.split(",").map((k) => k.trim()).filter(Boolean),
    suitableForText: form.suitableForText || undefined,
    sourceUrl: form.sourceUrl.trim() || undefined,
    priceText: form.priceKind ? undefined : form.priceText || undefined,
    ageMin: form.ageMin === "" ? null : Number(form.ageMin),
    ageMax: form.ageMax === "" ? null : Number(form.ageMax),
    pins: form.pins.map((p) => ({
      label: p.label,
      description: p.description,
      lat: p.lat,
      lng: p.lng,
      type: p.type,
    })),
  };
}
