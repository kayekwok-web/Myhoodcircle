import { EMPTY_CONTACT, type ContactForm, type PinScope } from "./activity-spec.ts";
import type { OccurrenceChange } from "./occurrence-overrides.ts";
import { emptyPriceRow, type BookingMode } from "./price-rows.ts";
import type { SendAccess } from "./send-access.ts";
import type { PlaceType, PriceRow, RecurrencePattern } from "./types.ts";

export type FormPin = {
  label: string;
  description: string;
  lat: number;
  lng: number;
  type: PlaceType;
  /** Who can find this point later. Defaults to this activity only. */
  scope: PinScope;
  address: string;
  /** The shared place it was picked from, if any. The pin keeps its own coordinates. */
  locationId: string;
};

export const DEFAULT_PATTERN: RecurrencePattern = { kind: "every", interval: 1, unit: "week" };

/** Everything the activity form edits. Never holds ids of other records, except the organiser profile. */
export type ActivityFormData = {
  /** "" means the account's own "Myself" profile. */
  organiserProfileId: string;
  locationLabel: string;
  /** Free text after the address, e.g. "Football Pitch A, Room 201". */
  locationDetail: string;
  pins: FormPin[];
  name: string;
  categoryId: string;
  categoryOther: string;
  highlights: string;
  description: string;
  /** ISO timestamps, or "" */
  startsAt: string;
  endsAt: string;
  allDay: boolean;
  /** "single": one activity (or a continuous multi-day one). "recurring": follows the master schedule. */
  schedule: "single" | "recurring";
  pattern: RecurrencePattern;
  repeatUntil: string;
  repeatCount: string;
  /** Cancelled dates of the master schedule (YYYY-MM-DD). */
  skipDates: string[];
  /** Edits to single dates and extra dates, kept apart from the master schedule. */
  occurrenceChanges: OccurrenceChange[];
  ageTags: string[];
  sendAccess: SendAccess;
  wheelchair: string;
  facilities: string[];
  priceRows: PriceRow[];
  bookingMode: BookingMode;
  bookingUrl: string;
  locationTags: string[];
  locationTagsOther: string;
  notes: string;
  contact: ContactForm;
  notifySavers: boolean;
  couponId: string;
  /** Carried through unedited from activities made before this form. */
  keywords: string;
  suitableForText: string;
  sourceUrl: string;
  ageMin: string;
  ageMax: string;
};

export const EMPTY_ACTIVITY_FORM: ActivityFormData = {
  organiserProfileId: "",
  locationLabel: "",
  locationDetail: "",
  pins: [],
  name: "",
  categoryId: "",
  categoryOther: "",
  highlights: "",
  description: "",
  startsAt: "",
  endsAt: "",
  allDay: false,
  schedule: "single",
  pattern: DEFAULT_PATTERN,
  repeatUntil: "",
  repeatCount: "",
  skipDates: [],
  occurrenceChanges: [],
  ageTags: [],
  sendAccess: "none",
  wheelchair: "",
  facilities: [],
  priceRows: [emptyPriceRow("age")],
  bookingMode: "drop_in",
  bookingUrl: "",
  locationTags: [],
  locationTagsOther: "",
  notes: "",
  contact: { ...EMPTY_CONTACT },
  notifySavers: true,
  couponId: "",
  keywords: "",
  suitableForText: "",
  sourceUrl: "",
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
      pattern: structuredClone(form.pattern),
      skipDates: [...form.skipDates],
      occurrenceChanges: structuredClone(form.occurrenceChanges),
      priceRows: form.priceRows.map((r) => ({ ...r })),
      locationTags: [...form.locationTags],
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
  "highlights",
  "startsAt",
  "endsAt",
  "allDay",
  "pattern",
  "repeatUntil",
  "repeatCount",
  "skipDates",
  "occurrenceChanges",
  "locationLabel",
  "locationDetail",
  "locationTags",
  "locationTagsOther",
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
    categoryOther: form.categoryId === "cat-other" ? form.categoryOther.trim() || undefined : undefined,
    highlights: form.highlights.trim() || undefined,
    description: form.description || undefined,
    notes: form.notes || undefined,
    locationLabel: form.locationLabel || undefined,
    locationDetail: form.locationDetail || undefined,
    startsAt: form.startsAt || null,
    endsAt: form.endsAt || null,
    allDay: false,
    pattern: form.schedule === "recurring" ? form.pattern : null,
    repeatUntil: form.schedule === "recurring" ? form.repeatUntil || undefined : undefined,
    repeatCount: form.schedule === "recurring" && form.repeatCount !== "" ? Number(form.repeatCount) : null,
    skipDates: form.schedule === "recurring" ? form.skipDates : [],
    occurrenceChanges: form.occurrenceChanges,
    ageTags: form.ageTags,
    sendAccess: form.sendAccess,
    wheelchair: form.wheelchair,
    facilities: form.facilities,
    priceRows: form.priceRows.filter(
      (r) => r.kind === "tag" || r.ageMin !== null || r.ageMax !== null || r.price.trim() !== "" || r.remarks.trim() !== "",
    ),
    bookingMode: form.bookingMode,
    bookingUrl: form.bookingUrl.trim() || undefined,
    locationTags: form.locationTags,
    locationTagsOther: form.locationTagsOther.trim() || undefined,
    contact: form.contact,
    notifySavers: form.notifySavers,
    couponId: options.includeCoupon ? form.couponId || undefined : undefined,
    draft: options.draft,
    keywords: form.keywords.split(",").map((k) => k.trim()).filter(Boolean),
    suitableForText: form.suitableForText || undefined,
    sourceUrl: form.sourceUrl.trim() || undefined,
    ageMin: form.ageMin === "" ? null : Number(form.ageMin),
    ageMax: form.ageMax === "" ? null : Number(form.ageMax),
    pins: form.pins.map((p) => ({
      label: p.label,
      description: p.description,
      lat: p.lat,
      lng: p.lng,
      type: p.type,
      scope: p.scope,
      address: p.address || undefined,
      locationId: p.locationId || undefined,
    })),
  };
}
