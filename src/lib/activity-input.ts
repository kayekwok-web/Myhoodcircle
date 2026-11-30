import {
  AGE_TAGS,
  MAX_DESCRIPTION_WORDS,
  countWords,
  MAX_TITLE,
  VALIDATION,
  ageRangeFromTags,
  isAgeTag,
  isFacility,
  isPointType,
  isLocationTag,
  isPinScope,
  isPriceKind,
  isWheelchair,
  priceLabel,
  MAX_HIGHLIGHTS,
  LOCATION_TAGS,
  type PinScope,
  type ContactForm,
  type PriceKind,
  MAX_CATEGORY_OTHER,
} from "./activity-spec.ts";
import { safeHttpUrl } from "./links.ts";
import { parseOccurrenceChanges, type OccurrenceChange } from "./occurrence-overrides.ts";
import { isBookingMode, legacyPriceFromRows, parsePriceRows, priceSummary, type BookingMode } from "./price-rows.ts";
import { isRepeatOption, parsePattern, repeatToPattern, resolveRepeatInput, normaliseWeekdays } from "./recurrence.ts";
import { DEFAULT_SEND_ACCESS, isSendAccess, type SendAccess } from "./send-access.ts";
import type { PlaceType, PriceRow, RecurrencePattern } from "./types.ts";
import { isValidEmail, normaliseEmail } from "./webmail.ts";

export const MAX_ACTIVITIES_PER_USER = 20;
const MAX_KEYWORDS = 24;
const MAX_KEYWORD_LEN = 48;
const MAX_SUITABLE = 280;
const MAX_PRICE_TEXT = 120;
const MAX_PRICE_AMOUNT = 40;
const MAX_NOTES = 2000;
const MAX_PIN_LABEL = 120;
const MAX_PIN_NOTE = 400;
const MAX_LOCATION_LABEL = 240;
const MAX_CONTACT_FIELD = 200;

export const CATEGORY_IDS = [
  "cat-sport",
  "cat-music",
  "cat-arts",
  "cat-markets",
  "cat-family",
  "cat-nature",
  "cat-community",
  "cat-food",
  "cat-education",
  "cat-other",
] as const;

export type ActivityBody = {
  organiserProfileId?: string;
  name?: string;
  categoryId?: string;
  categoryOther?: string;
  description?: string;
  notes?: string;
  locationLabel?: string;
  locationDetail?: string;
  highlights?: string;
  pins?: Array<{
    label?: string;
    description?: string;
    lat: number;
    lng: number;
    type?: string;
    scope?: string;
    address?: string;
    locationId?: string;
  }>;
  pattern?: unknown;
  priceRows?: unknown;
  bookingMode?: string;
  locationTags?: string[];
  locationTagsOther?: string;
  occurrenceChanges?: unknown;
  startsAt?: string | null;
  endsAt?: string | null;
  allDay?: boolean;
  repeat?: string;
  repeatWeekdays?: number[];
  repeatUntil?: string;
  repeatCount?: number | string | null;
  skipDates?: string[];
  ageTags?: string[];
  sendAccess?: string;
  wheelchair?: string;
  facilities?: string[];
  priceKind?: string;
  priceAmount?: string;
  priceFrom?: boolean;
  /** A web link or a phone number. */
  bookingUrl?: string;
  contact?: Partial<ContactForm>;
  notifySavers?: boolean;
  couponId?: string;
  draft?: boolean;
  /** Carried through from activities made before the richer form; not shown in it. */
  keywords?: string[];
  suitableForText?: string;
  sourceUrl?: string;
  priceText?: string;
  ageMin?: number | string | null;
  ageMax?: number | string | null;
};

export type ParsedActivity = {
  organiserProfileId: string;
  name: string;
  categoryId: string;
  categoryOther: string;
  description: string;
  notes: string;
  locationLabel: string;
  locationDetail: string;
  highlights: string;
  pins: Array<{
    label: string;
    description: string;
    lat: number;
    lng: number;
    type: PlaceType;
    scope: PinScope;
    address: string;
    locationId: string;
  }>;
  priceRows: PriceRow[];
  bookingMode: BookingMode;
  locationTags: string[];
  locationTagsOther: string;
  occurrenceChanges: OccurrenceChange[];
  startsAt: string | null;
  endsAt: string | null;
  allDay: boolean;
  recurrence: RecurrencePattern | null;
  recurrenceEndsOn: string | null;
  recurrenceCount: number | null;
  recurrenceSkip: string[];
  ageTags: string[];
  ageMin: number | null;
  ageMax: number | null;
  sendAccess: SendAccess;
  wheelchair: string;
  facilities: string[];
  priceKind: PriceKind | "";
  priceAmount: string;
  priceFrom: boolean;
  priceText: string;
  bookingUrl: string;
  bookingPhone: string;
  contact: ContactForm;
  notifySavers: boolean;
  couponId: string;
  keywords: string[];
  suitableForText: string;
  sourceUrl: string;
};

type Result = { ok: true; value: ParsedActivity } | { ok: false; error: string };

function age(value: number | string | null | undefined): number | null | "bad" {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 0 || n > 120) return "bad";
  return n;
}

function isoOrNull(value: string | null | undefined): string | null | "bad" {
  if (!value) return null;
  const t = Date.parse(value);
  return Number.isFinite(t) ? new Date(t).toISOString() : "bad";
}

function validCoords(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
}

function webLink(raw: string): string | null {
  const text = raw.trim();
  if (!text) return "";
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  return safeHttpUrl(withScheme);
}

/** A phone number: digits with optional +, spaces, brackets, dots or dashes, and no letters. */
export function looksLikePhone(text: string): boolean {
  return /^[+(]?[\d][\d\s().-]*$/.test(text) && text.replace(/\D/g, "").length >= 6;
}

function parseContact(input: ActivityBody["contact"]): { ok: true; value: ContactForm } | { ok: false; error: string } {
  const c = input ?? {};
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const name = text(c.name);
  const email = text(c.email);
  const phone = text(c.phone);
  const address = text(c.address);
  const website = text(c.website);
  for (const v of [name, email, phone, address, website]) {
    if (v.length > MAX_CONTACT_FIELD) return { ok: false, error: "A contact detail is too long." };
  }
  if (email && !isValidEmail(email)) return { ok: false, error: "The contact email does not look right." };
  let site = "";
  if (website) {
    const safe = webLink(website);
    if (!safe) return { ok: false, error: "The contact website must be a web address." };
    site = safe;
  }
  const linksIn = Array.isArray(c.links) ? c.links : [];
  const links: string[] = [];
  for (const raw of linksIn) {
    const text = typeof raw === "string" ? raw.trim() : "";
    if (!text) continue;
    if (text.length > MAX_CONTACT_FIELD) return { ok: false, error: "A contact detail is too long." };
    const safe = webLink(text);
    if (!safe) return { ok: false, error: "Each website or social link must be a web address." };
    if (!links.includes(safe)) links.push(safe);
  }
  return {
    ok: true,
    value: {
      name,
      email: email ? normaliseEmail(email) : "",
      phone,
      address,
      website: site,
      links,
      hideName: Boolean(c.hideName),
      hideEmail: c.hideEmail === undefined ? true : Boolean(c.hideEmail),
      hidePhone: Boolean(c.hidePhone),
      hideAddress: Boolean(c.hideAddress),
      hideWebsite: Boolean(c.hideWebsite),
    },
  };
}

/**
 * One validator for create, edit, draft-save and publish. Drafts relax only the
 * "complete" rules (title, location, start time); every length, URL and
 * coordinate check applies to drafts too. Everything else is optional.
 */
export function parseActivityBody(body: ActivityBody, options: { draft: boolean }): Result {
  const draft = options.draft;

  const name = (body.name ?? "").trim();
  if (name.length > MAX_TITLE) return { ok: false, error: `The title can be at most ${MAX_TITLE} characters.` };
  if (!draft && !name) return { ok: false, error: VALIDATION.title };

  const highlights = (body.highlights ?? "").trim();
  if (highlights.length > MAX_HIGHLIGHTS) {
    return { ok: false, error: `Highlights can be at most ${MAX_HIGHLIGHTS} characters.` };
  }

  const pinsIn = Array.isArray(body.pins) ? body.pins : [];
  if (!draft && pinsIn.length === 0) return { ok: false, error: VALIDATION.location };
  const pins: ParsedActivity["pins"] = [];
  for (const pin of pinsIn) {
    const lat = Number(pin.lat);
    const lng = Number(pin.lng);
    if (!validCoords(lat, lng) || (lat === 0 && lng === 0)) return { ok: false, error: VALIDATION.pinOnMap };
    const label = (pin.label ?? "").trim().slice(0, MAX_PIN_LABEL);
    if (!label && !draft) return { ok: false, error: VALIDATION.pinName };
    pins.push({
      label: label || "Point",
      description: (pin.description ?? "").trim().slice(0, MAX_PIN_NOTE),
      lat,
      lng,
      type: isPointType(pin.type) ? pin.type : "other",
      scope: isPinScope(pin.scope) ? pin.scope : "activity",
      address: (pin.address ?? "").trim().slice(0, 300),
      locationId: /^[0-9a-f-]{36}$/i.test(pin.locationId ?? "") ? (pin.locationId as string) : "",
    });
  }

  const locationLabel = (body.locationLabel ?? "").trim();
  if (locationLabel.length > MAX_LOCATION_LABEL) return { ok: false, error: "The place name is too long." };
  const locationDetail = (body.locationDetail ?? "").trim();
  if (locationDetail.length > MAX_LOCATION_LABEL) return { ok: false, error: "The location details are too long." };

  const categoryId = (body.categoryId ?? "").trim();
  if (categoryId && !(CATEGORY_IDS as readonly string[]).includes(categoryId)) {
    return { ok: false, error: "Choose one of the listed categories." };
  }

  const categoryOther = categoryId === "cat-other" ? (body.categoryOther ?? "").trim() : "";
  if (categoryOther.length > MAX_CATEGORY_OTHER) {
    return { ok: false, error: `The category can be at most ${MAX_CATEGORY_OTHER} characters.` };
  }

  const description = (body.description ?? "").trim();
  if (countWords(description) > MAX_DESCRIPTION_WORDS) {
    return { ok: false, error: `The activity details can be at most ${MAX_DESCRIPTION_WORDS} words.` };
  }
  const notes = (body.notes ?? "").trim();
  if (notes.length > MAX_NOTES) return { ok: false, error: "The additional notes are too long." };

  const tagsIn = Array.isArray(body.ageTags) ? body.ageTags : [];
  if (tagsIn.some((t) => !isAgeTag(t))) return { ok: false, error: "Choose ages from the list." };
  const ageTags = AGE_TAGS.map((t) => t.id as string).filter((id) => tagsIn.includes(id));

  let ageMin: number | null;
  let ageMax: number | null;
  if (ageTags.length > 0) {
    ({ min: ageMin, max: ageMax } = ageRangeFromTags(ageTags));
  } else {
    const a = age(body.ageMin);
    const b = age(body.ageMax);
    if (a === "bad" || b === "bad") return { ok: false, error: "Ages must be whole numbers from 0 to 120." };
    if (a !== null && b !== null && b < a) {
      return { ok: false, error: "Maximum age must not be below minimum age." };
    }
    ageMin = a;
    ageMax = b;
  }

  if (body.sendAccess !== undefined && !isSendAccess(body.sendAccess)) {
    return { ok: false, error: "Choose a valid SEN option." };
  }
  const sendAccess: SendAccess = isSendAccess(body.sendAccess) ? body.sendAccess : DEFAULT_SEND_ACCESS;

  const wheelchair = body.wheelchair ?? "";
  if (!isWheelchair(wheelchair)) return { ok: false, error: "Choose a valid wheelchair access option." };

  const facilitiesIn = Array.isArray(body.facilities) ? body.facilities : [];
  if (facilitiesIn.some((f) => !isFacility(f))) return { ok: false, error: "Choose facilities from the list." };
  const facilities = [...new Set(facilitiesIn)] as string[];

  let priceKind: PriceKind | "" = "";
  let priceAmount = "";
  let priceFrom = false;
  let priceText = "";
  let priceRows: PriceRow[] = [];
  if (body.priceRows !== undefined) {
    const parsed = parsePriceRows(body.priceRows);
    if (!parsed.ok) return { ok: false, error: parsed.error };
    priceRows = parsed.rows;
    const legacy = legacyPriceFromRows(priceRows);
    priceKind = legacy.kind;
    priceAmount = legacy.amount ?? "";
    priceFrom = legacy.from;
    priceText = priceSummary(priceRows);
  } else {
    const priceKindIn = body.priceKind ?? "";
    if (priceKindIn !== "" && !isPriceKind(priceKindIn)) return { ok: false, error: "Choose a valid price option." };
    priceKind = priceKindIn as PriceKind | "";
    priceAmount = priceKind === "paid" ? (body.priceAmount ?? "").trim() : "";
    if (priceAmount.length > MAX_PRICE_AMOUNT) return { ok: false, error: "The price is too long." };
    priceFrom = priceKind === "paid" && Boolean(body.priceFrom);
    const legacyPrice = (body.priceText ?? "").trim();
    if (legacyPrice.length > MAX_PRICE_TEXT) return { ok: false, error: "Price text is too long." };
    priceText = priceKind ? priceLabel({ kind: priceKind, amount: priceAmount, from: priceFrom }) : legacyPrice;
  }

  if (body.bookingMode !== undefined && !isBookingMode(body.bookingMode)) {
    return { ok: false, error: "Choose drop in, booking required or booking recommended." };
  }
  const bookingMode: BookingMode = isBookingMode(body.bookingMode) ? body.bookingMode : "drop_in";

  const tagsInput = Array.isArray(body.locationTags) ? body.locationTags : [];
  if (tagsInput.some((t) => !isLocationTag(t))) return { ok: false, error: "Choose place tags from the list." };
  const locationTags = LOCATION_TAGS.map((t) => t.id as string).filter((id) => tagsInput.includes(id));
  const locationTagsOther = (body.locationTagsOther ?? "").trim();
  if (locationTagsOther.length > 200) return { ok: false, error: "The other place tags are too long." };

  const bookingRaw = bookingMode === "drop_in" ? "" : (body.bookingUrl ?? "").trim();
  let bookingUrl = "";
  let bookingPhone = "";
  if (bookingRaw) {
    if (looksLikePhone(bookingRaw)) bookingPhone = bookingRaw.slice(0, MAX_CONTACT_FIELD);
    else {
      const safe = webLink(bookingRaw);
      if (!safe) return { ok: false, error: "Enter a booking web link or a phone number." };
      bookingUrl = safe;
    }
  }

  const contact = parseContact(body.contact);
  if (!contact.ok) return contact;

  const keywordsIn = body.keywords ?? [];
  if (!Array.isArray(keywordsIn) || keywordsIn.length > MAX_KEYWORDS) return { ok: false, error: "Too many keywords." };
  const keywords = keywordsIn.map((k) => String(k).trim().slice(0, MAX_KEYWORD_LEN)).filter(Boolean);
  const suitableForText = (body.suitableForText ?? "").trim();
  if (suitableForText.length > MAX_SUITABLE) return { ok: false, error: "Suitable-for text is too long." };
  const rawUrl = (body.sourceUrl ?? "").trim();
  let sourceUrl = "";
  if (rawUrl) {
    const safe = safeHttpUrl(rawUrl);
    if (!safe) return { ok: false, error: "The link must start with http:// or https://." };
    sourceUrl = safe;
  }

  const startsAt = isoOrNull(body.startsAt);
  const endsAt = isoOrNull(body.endsAt);
  if (startsAt === "bad" || endsAt === "bad") return { ok: false, error: "Enter valid start and end times." };
  if (!draft && !startsAt) return { ok: false, error: "Please choose a start date and time." };
  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) {
    return { ok: false, error: VALIDATION.endBeforeStart };
  }

  let recurrence: RecurrencePattern | null = null;
  let recurrenceEndsOn: string | null = null;
  let recurrenceCount: number | null = null;
  let recurrenceSkip: string[] = [];
  if (!startsAt) {
    if (body.pattern) {
      const checked = parsePattern(body.pattern);
      if (!checked.ok) return { ok: false, error: checked.error };
      recurrence = checked.pattern;
    } else {
      const chosen = isRepeatOption(body.repeat) ? body.repeat : "none";
      recurrence = repeatToPattern(chosen, normaliseWeekdays(body.repeatWeekdays ?? []));
    }
  } else {
    const rule = resolveRepeatInput({
      pattern: body.pattern,
      repeat: body.repeat,
      repeatUntil: body.repeatUntil,
      repeatCount: body.repeatCount,
      repeatWeekdays: body.repeatWeekdays,
      skipDates: body.skipDates,
      startsAt,
      endsAt,
    });
    if (!rule.ok) return { ok: false, error: rule.error };
    recurrence = rule.pattern;
    recurrenceEndsOn = rule.endsOn;
    recurrenceCount = rule.count;
    recurrenceSkip = rule.skip;
  }

  if (!draft && !recurrence && !endsAt) return { ok: false, error: VALIDATION.endRequired };
  if (recurrence && endsAt && Date.parse(endsAt) >= Date.parse("2028-01-01T00:00:00Z")) {
    return { ok: false, error: VALIDATION.endTooLate };
  }

  const changes = parseOccurrenceChanges(body.occurrenceChanges);
  if (!changes.ok) return { ok: false, error: changes.error };

  if (draft) {
    const hasContent = Boolean(name || description || notes || pins.length || locationLabel || sourceUrl);
    if (!hasContent) return { ok: false, error: "Add something before saving a draft." };
  }

  return {
    ok: true,
    value: {
      organiserProfileId: (body.organiserProfileId ?? "").trim(),
      name,
      categoryId,
      categoryOther,
      description,
      notes,
      locationLabel,
      locationDetail,
      highlights,
      pins,
      priceRows,
      bookingMode,
      locationTags,
      locationTagsOther,
      occurrenceChanges: changes.changes,
      startsAt,
      endsAt,
      allDay: Boolean(body.allDay),
      recurrence,
      recurrenceEndsOn,
      recurrenceCount,
      recurrenceSkip,
      ageTags,
      ageMin,
      ageMax,
      sendAccess,
      wheelchair,
      facilities,
      priceKind,
      priceAmount,
      priceFrom,
      priceText,
      bookingUrl,
      bookingPhone,
      contact: contact.value,
      notifySavers: body.notifySavers === undefined ? true : Boolean(body.notifySavers),
      couponId: (body.couponId ?? "").trim(),
      keywords,
      suitableForText,
      sourceUrl,
    },
  };
}
