import { DEFAULT_SEND_ACCESS, isSendAccess, type SendAccess } from "@/lib/send-access";
import "server-only";
import { safeHttpUrl } from "@/lib/links";
import { isValidCoords } from "@/lib/places";
import {
  isRepeatOption,
  repeatToPattern,
  resolveRepeatInput,
} from "@/lib/recurrence";
import type { PosterIdentityKind } from "@/lib/activity-form";
import type { RecurrencePattern } from "@/lib/types";

export const MAX_ACTIVITIES_PER_USER = 20;
const MAX_PINS = 40;
const MAX_NAME = 160;
const MAX_KEYWORDS = 24;
const MAX_KEYWORD_LEN = 48;
const MAX_SUITABLE = 280;
const MAX_DESCRIPTION = 2000;
const MAX_PRICE = 120;
const MAX_PIN_LABEL = 120;
const MAX_PIN_DESC = 400;
const MAX_BUSINESS = 120;

export type ActivityBody = {
  name?: string;
  posterIdentity?: PosterIdentityKind;
  businessName?: string;
  keywords?: string[];
  suitableForText?: string;
  description?: string;
  priceText?: string;
  sourceUrl?: string;
  ageMin?: number | string | null;
  ageMax?: number | string | null;
  startsAt?: string | null;
  endsAt?: string | null;
  repeat?: string;
  repeatUntil?: string;
  couponId?: string;
  sendAccess?: string;
  draft?: boolean;
  pins?: Array<{ label?: string; description?: string; lat: number; lng: number }>;
};

export type ParsedActivity = {
  name: string;
  organisationName: string;
  keywords: string[];
  suitableForText: string;
  description: string;
  priceText: string;
  sourceUrl: string;
  ageMin: number | null;
  ageMax: number | null;
  startsAt: string | null;
  endsAt: string | null;
  recurrence: RecurrencePattern | null;
  recurrenceEndsOn: string | null;
  couponId: string;
  sendAccess: SendAccess;
  pins: Array<{ label: string; description: string; lat: number; lng: number }>;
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

/**
 * One validator for create, edit, draft-save and publish. Drafts relax only
 * the "complete" rules (name, pin, repeat dates); every length cap, URL
 * scheme check and coordinate check applies to drafts too.
 */
export function parseActivityBody(
  body: ActivityBody,
  user: { displayName: string; email: string },
  options: { draft: boolean },
): Result {
  const draft = options.draft;
  const name = (body.name ?? "").trim();
  if (name.length > MAX_NAME) return { ok: false, error: "Activity name is too long." };
  if (!draft && !name) return { ok: false, error: "Activity name is required." };

  const pinsIn = body.pins ?? [];
  if (!draft && pinsIn.length === 0) {
    return { ok: false, error: "Add at least one map pin." };
  }
  if (pinsIn.length > MAX_PINS) {
    return { ok: false, error: `At most ${MAX_PINS} pins per activity.` };
  }
  const pins: ParsedActivity["pins"] = [];
  for (const pin of pinsIn) {
    const lat = Number(pin.lat);
    const lng = Number(pin.lng);
    if (!isValidCoords(lat, lng)) {
      return { ok: false, error: "Each pin needs valid map coordinates." };
    }
    pins.push({
      label: (pin.label ?? "").trim().slice(0, MAX_PIN_LABEL) || "Pin",
      description: (pin.description ?? "").trim().slice(0, MAX_PIN_DESC),
      lat,
      lng,
    });
  }

  if (body.sendAccess !== undefined && !isSendAccess(body.sendAccess)) {
    return { ok: false, error: "Choose a valid SEND option." };
  }
  const sendAccess: SendAccess = isSendAccess(body.sendAccess)
    ? body.sendAccess
    : DEFAULT_SEND_ACCESS;

  const keywordsIn = body.keywords ?? [];
  if (!Array.isArray(keywordsIn) || keywordsIn.length > MAX_KEYWORDS) {
    return { ok: false, error: "Too many keywords." };
  }
  const keywords = keywordsIn
    .map((k) => String(k).trim().slice(0, MAX_KEYWORD_LEN))
    .filter(Boolean);

  const suitableForText = (body.suitableForText ?? "").trim();
  if (suitableForText.length > MAX_SUITABLE) {
    return { ok: false, error: "Suitable-for text is too long." };
  }
  const description = (body.description ?? "").trim();
  if (description.length > MAX_DESCRIPTION) {
    return { ok: false, error: "Description is too long." };
  }
  const priceText = (body.priceText ?? "").trim();
  if (priceText.length > MAX_PRICE) return { ok: false, error: "Price text is too long." };

  const kind: PosterIdentityKind =
    body.posterIdentity === "home_business" || body.posterIdentity === "company"
      ? body.posterIdentity
      : "personal";
  const personal =
    user.displayName.trim() || user.email.split("@")[0] || "Neighbour";
  let organisationName = personal;
  if (kind !== "personal") {
    const business = (body.businessName ?? "").trim();
    if (business.length > MAX_BUSINESS) {
      return { ok: false, error: "Business name is too long." };
    }
    if (!business && !draft) {
      return { ok: false, error: "Enter a business name for this identity." };
    }
    organisationName = business || personal;
  }

  const rawUrl = (body.sourceUrl ?? "").trim();
  let sourceUrl = "";
  if (rawUrl) {
    const safe = safeHttpUrl(rawUrl);
    if (!safe) {
      return { ok: false, error: "The link must start with http:// or https://." };
    }
    sourceUrl = safe;
  }

  const ageMin = age(body.ageMin);
  const ageMax = age(body.ageMax);
  if (ageMin === "bad" || ageMax === "bad") {
    return { ok: false, error: "Ages must be whole numbers from 0 to 120." };
  }
  if (ageMin !== null && ageMax !== null && ageMax < ageMin) {
    return { ok: false, error: "Maximum age must not be below minimum age." };
  }

  const startsAt = isoOrNull(body.startsAt);
  const endsAt = isoOrNull(body.endsAt);
  if (startsAt === "bad" || endsAt === "bad") {
    return { ok: false, error: "Enter valid start and end times." };
  }
  if (startsAt && endsAt && Date.parse(endsAt) < Date.parse(startsAt)) {
    return { ok: false, error: "End time must be after the start time." };
  }

  let recurrence: RecurrencePattern | null = null;
  let recurrenceEndsOn: string | null = null;
  const repeatChosen = isRepeatOption(body.repeat) ? body.repeat : "none";
  if (draft && (!startsAt || !endsAt)) {
    recurrence = repeatToPattern(repeatChosen);
    const until = (body.repeatUntil ?? "").trim();
    recurrenceEndsOn = recurrence && /^\d{4}-\d{2}-\d{2}$/.test(until) ? until : null;
  } else {
    const rule = resolveRepeatInput({
      repeat: body.repeat,
      repeatUntil: body.repeatUntil,
      startsAt,
      endsAt,
    });
    if (!rule.ok) return { ok: false, error: rule.error };
    recurrence = rule.pattern;
    recurrenceEndsOn = rule.endsOn;
  }

  if (draft) {
    const hasContent = Boolean(
      name || description || suitableForText || sourceUrl || keywords.length || pins.length,
    );
    if (!hasContent) {
      return { ok: false, error: "Add something before saving a draft." };
    }
  }

  return {
    ok: true,
    value: {
      name,
      organisationName,
      keywords,
      suitableForText,
      description,
      priceText,
      sourceUrl,
      ageMin,
      ageMax,
      startsAt,
      endsAt,
      recurrence,
      recurrenceEndsOn,
      couponId: (body.couponId ?? "").trim(),
      sendAccess,
      pins,
    },
  };
}
