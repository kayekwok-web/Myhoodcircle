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
  | "dogs_welcome";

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
  website?: string;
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
  validUntil?: string;
  distanceMiles?: number;
  /** The one activity this coupon belongs to (activity id). */
  activityId?: string;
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
