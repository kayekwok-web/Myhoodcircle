import type { SendAccess, SendChoice } from "@/lib/send-access";
export type PlaceType =
  | "parking"
  | "shuttle"
  | "entrance"
  | "meeting"
  | "parade_start"
  | "parade_finish"
  | "toilet"
  | "trail"
  | "artwork"
  | "accessible_entrance"
  | "stage"
  | "stall"
  | "wheelchair_viewing"
  | "other";

export type LinkType =
  | "event_website"
  | "event_map"
  | "booking"
  | "more_info"
  | "other";

export type RecurrencePattern =
  | {
      kind: "every";
      interval: number;
      unit: "day" | "week" | "month" | "year";
      /** Weekly only: days of the week, 1 (Monday) to 7 (Sunday). Empty means the start date's weekday. */
      weekdays?: number[];
    }
  | {
      kind: "nth_weekday";
      nth: "first" | "second" | "third" | "fourth" | "last";
      weekday:
        | "monday"
        | "tuesday"
        | "wednesday"
        | "thursday"
        | "friday"
        | "saturday"
        | "sunday";
    }
  | {
      kind: "day_of_month";
      day: number;
      /** Set for a yearly rule ("on the 25th of December"); absent means every month. */
      month?: number;
    };

export type AgeRule =
  | { kind: "not_admitted"; minAge?: number; maxAge?: number; note?: string }
  | {
      kind: "price";
      minAge?: number;
      maxAge?: number;
      amount: number;
      currency: "GBP";
      note?: string;
    }
  | { kind: "free"; minAge?: number; maxAge?: number; note?: string };

export type AccessibilityTag =
  | "free"
  | "family"
  | "walking_independently"
  | "wheelchair"
  | "pushchair"
  | "indoor"
  | "outdoor"
  | "quiet"
  | "baby_friendly"
  | "parking"
  | "changing"
  | "dogs_welcome"
  | "drop_in"
  | "free_parking";

export interface Place {
  id: string;
  name: string;
  type: PlaceType;
  lat: number;
  lng: number;
  address?: string;
  postcode?: string;
  note?: string;
  time?: string;
  primary?: boolean;
}

export interface PriceRow {
  kind: "age" | "tag";
  tag?: PriceTag;
  /** Text for the "Other" tag. */
  otherLabel?: string;
  ageMin: number | null;
  ageMax: number | null;
  /** Pounds as typed; empty means free. */
  price: string;
  remarks: string;
}

export type PriceTag =
  | "donation"
  | "family"
  | "concession"
  | "students"
  | "baby_friendly"
  | "sen_only"
  | "sen_welcome"
  | "disabled_welcome"
  | "walking_independently"
  | "other";

export interface UsefulLink {
  id: string;
  type: LinkType;
  label?: string;
  url: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
}

export interface Occurrence {
  id: string;
  startsAt: string;
  endsAt: string;
  cancelled?: boolean;
  note?: string;
  /** The schedule date this occurrence belongs to (YYYY-MM-DD); stays the same if its time moves. */
  date?: string;
  /** True when the organiser changed this occurrence from the master schedule. */
  changed?: boolean;
  /** True for an extra date added outside the repeating pattern. */
  added?: boolean;
  /** Details that differ from the activity's own for this date. */
  name?: string;
  description?: string;
  notes?: string;
  highlights?: string;
  locationLabel?: string;
  places?: Place[];
}

export interface Activity {
  id: string;
  slug: string;
  name: string;
  organisationId: string;
  organisationName: string;
  categoryIds: string[];
  keywords: string[];
  tags: AccessibilityTag[];
  /** Defaults to "none" when absent. */
  sendAccess?: SendAccess;
  suitableForText?: string;
  description?: string;
  priceText?: string;
  ageMin?: number;
  ageMax?: number;
  ageSpecial?: ("18+" | "60+" | "65+")[];
  ageRules: AgeRule[];
  places: Place[];
  links: UsefulLink[];
  recurrence?: RecurrencePattern;
  recurrenceEndsOn?: string;
  recurrenceExceptions?: string[];
  occurrences: Occurrence[];
  /** The one coupon attached to this activity (coupon id), for seed data. */
  couponId?: string;
  published: boolean;
  status: "draft" | "published" | "archived";
  /** Who posted it, as shown publicly. Absent for seed activities. */
  organiser?: ActivityOrganiser;
  /** Extra detail from the create form. All optional. */
  ageTags?: string[];
  wheelchair?: string;
  facilities?: string[];
  price?: { kind: "free" | "paid" | "donation"; amount?: string; from?: boolean };
  bookingUrl?: string;
  /** Booking by phone instead of a link. */
  bookingPhone?: string;
  /** Free text after the address, e.g. "Football Pitch A, Room 201". */
  locationDetail?: string;
  bookingMode?: "drop_in" | "required" | "recommended";
  highlights?: string;
  /** Free text from the "Others" box under the place tags. */
  placeNotes?: string;
  /** Age and tag price rows as entered; the summary on cards is built from these. */
  priceRows?: PriceRow[];
  notes?: string;
  contact?: PublicContact;
  allDay?: boolean;
  /** Set when the organiser cancelled the whole activity. */
  cancelledAt?: string;
}

export interface ActivityOrganiser {
  profileId: string;
  kind: string;
  /** Domain after the @, only when the owner chose to show it and the email is verified. */
  domain: string | null;
}

/** Contact details for one activity. Fields the organiser hid are never present. */
export interface PublicContact {
  name?: string;
  email?: string;
  phone?: string;
  address?: string;
  website?: string;
  links?: string[];
}

export interface Organisation {
  id: string;
  name: string;
  email: string;
}

export interface Coupon {
  id: string;
  slug: string;
  /** Set for coupons whose merchant has a profile page. */
  organiserSlug?: string;
  /** Stable organiser id (same as the organiser's activities for posted content). */
  organiserId?: string;
  title: string;
  merchantName: string;
  offer: string;
  /** Longer extra terms. Empty when the organiser left them out. */
  otherTerms?: string;
  validUntil?: string;
  distanceMiles?: number;
  /** The one activity this coupon belongs to (activity id). */
  activityId?: string;
  /** Profile the coupon was posted as. Owner forms use this to filter activities. */
  organiserProfileId?: string;
  /** True for an unpublished draft (owner and testers only). */
  draft?: boolean;
}

/** Feel-good Local Buzz story with a place for nearest→farthest sort. */
export interface LocalBuzzPost {
  id: string;
  title: string;
  placeLabel: string;
  lat: number;
  lng: number;
  /** Two short sentences. */
  blurb: string;
  sourceUrl: string;
  sourceLabel: string;
}

export interface SearchLocation {
  label: string;
  lat: number;
  lng: number;
  kind: "current" | "postcode" | "town" | "area" | "place";
}

export type TimePreset = "am" | "pm" | null;

export interface FilterState {
  /** Inclusive start date `YYYY-MM-DD`; null = no date filter. */
  dateStart: string | null;
  /** Inclusive end date; null with dateStart = single-day search. */
  dateEnd: string | null;
  /** Minutes from midnight; null means no clock-time filter. */
  timeStartMinutes: number | null;
  timeEndMinutes: number | null;
  /** Which AM/PM preset is selected; cleared on manual timeline drag. */
  timePreset: TimePreset;
  ages: number[];
  specialAges: ("18+" | "60+" | "65+")[];
  categoryIds: string[];
  /** Free-text when Category "Other" is selected. */
  otherCategoryText: string;
  more: AccessibilityTag[];
  /** Independent SEND choices; empty = no SEND filter. */
  send: SendChoice[];
  keyword: string;
  where: SearchLocation | null;
  /** Set by tapping an organiser name on a card. */
  organiser?: { id: string; name: string } | null;
}
