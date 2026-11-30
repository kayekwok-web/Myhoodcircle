import type { AgeRule, PriceRow, PriceTag } from "./types.ts";

/** Price rows and booking for the create form, and the short price line shown on cards. */

export const PRICE_TAGS: ReadonlyArray<{ id: PriceTag; label: string }> = [
  { id: "donation", label: "Donation" },
  { id: "family", label: "Family" },
  { id: "concession", label: "Concession" },
  { id: "students", label: "Students" },
  { id: "baby_friendly", label: "Baby friendly" },
  { id: "sen_only", label: "SEN only" },
  { id: "sen_welcome", label: "SEN welcome" },
  { id: "disabled_welcome", label: "Disabled welcome" },
  { id: "walking_independently", label: "Walking independently" },
  { id: "other", label: "Other" },
];

export type BookingMode = "drop_in" | "required" | "recommended";

export const BOOKING_MODES: ReadonlyArray<{ id: BookingMode; label: string }> = [
  { id: "drop_in", label: "Drop in" },
  { id: "required", label: "Booking required" },
  { id: "recommended", label: "Booking recommended" },
];

export function isBookingMode(value: unknown): value is BookingMode {
  return value === "drop_in" || value === "required" || value === "recommended";
}

export function priceTagLabel(tag: PriceTag | undefined, otherLabel?: string): string {
  if (tag === "other") return otherLabel?.trim() || "Other";
  return PRICE_TAGS.find((t) => t.id === tag)?.label ?? "";
}

export const MAX_PRICE_ROWS = 50;
const MAX_PRICE = 10_000;

export type ParsedPriceRows = { ok: true; rows: PriceRow[] } | { ok: false; error: string };

function age(value: unknown): number | null | "bad" {
  if (value === undefined || value === null || value === "") return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 120 ? n : "bad";
}

export function formatPounds(amount: number): string {
  return `£${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
}

export function parsePriceRows(input: unknown): ParsedPriceRows {
  if (input === undefined || input === null) return { ok: true, rows: [] };
  if (!Array.isArray(input)) return { ok: false, error: "Prices are not valid." };
  if (input.length > MAX_PRICE_ROWS) return { ok: false, error: "That is too many price rows." };
  const rows: PriceRow[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== "object") return { ok: false, error: "Prices are not valid." };
    const r = raw as Record<string, unknown>;
    const isTag = r.kind === "tag";
    const tag = PRICE_TAGS.find((t) => t.id === r.tag)?.id;
    if (isTag && !tag) return { ok: false, error: "Choose a price tag." };
    const otherLabel = typeof r.otherLabel === "string" ? r.otherLabel.trim().slice(0, 40) : "";
    if (isTag && tag === "other" && !otherLabel) {
      return { ok: false, error: "Please say what the “Other” price is for." };
    }
    const ageMin = isTag ? null : age(r.ageMin);
    const ageMax = isTag ? null : age(r.ageMax);
    if (ageMin === "bad" || ageMax === "bad") return { ok: false, error: "Ages must be whole numbers from 0 to 120." };
    if (ageMin !== null && ageMax !== null && ageMin > ageMax) {
      return { ok: false, error: "The youngest age can’t be above the oldest." };
    }
    let price = "";
    const rawPrice = typeof r.price === "number" ? String(r.price) : typeof r.price === "string" ? r.price : "";
    const typed = rawPrice.replace(/[£\s]/g, "");
    if (typed) {
      const amount = Number(typed);
      if (!Number.isFinite(amount) || amount < 0 || amount > MAX_PRICE) {
        return { ok: false, error: "Enter a price in pounds, like 5 or 7.50." };
      }
      price = amount === 0 ? "" : String(Math.round(amount * 100) / 100);
    }
    const remarks = typeof r.remarks === "string" ? r.remarks.trim().slice(0, 120) : "";
    rows.push(
      isTag
        ? { kind: "tag", tag, ...(tag === "other" ? { otherLabel } : {}), ageMin: null, ageMax: null, price, remarks }
        : { kind: "age", ageMin, ageMax, price, remarks },
    );
  }
  return { ok: true, rows };
}

const amountOf = (row: PriceRow) => (row.price ? Number(row.price) : 0);

/** "Free", "£10", "Free–£5", "£3–£8" or "Donation". No rows means nothing was charged, so Free. */
export function priceSummary(rows: readonly PriceRow[]): string {
  const amounts = rows.map(amountOf);
  const paid = amounts.filter((a) => a > 0);
  if (paid.length === 0) {
    const donation = rows.some((r) => r.kind === "tag" && r.tag === "donation");
    return donation ? "Donation" : "Free";
  }
  const max = Math.max(...paid);
  const min = Math.min(...amounts);
  if (min === max) return formatPounds(max);
  return `${min === 0 ? "Free" : formatPounds(min)}–${formatPounds(max)}`;
}

export function bookingSuffix(mode: BookingMode | undefined): string {
  if (mode === "required") return "Booking required";
  if (mode === "recommended") return "Booking recommended";
  return "";
}

/** The card line: "Free", "Free, Booking recommended" or "£10 Booking required". Drop in is not shown. */
export function priceAndBookingLine(rows: readonly PriceRow[], mode: BookingMode | undefined): string {
  const price = priceSummary(rows);
  const booking = bookingSuffix(mode);
  if (!booking) return price;
  return `${price}${price.startsWith("£") ? " " : ", "}${booking}`;
}

/** Plain-words age range for a row: "Ages 0 to 3", "Ages 4 and over", "Age 5", or "" when no age was set. */
export function ageRangeWords(ageMin: number | null, ageMax: number | null): string {
  if (ageMin === null && ageMax === null) return "";
  const min = ageMin ?? 0;
  if (ageMax === null) return `Ages ${min} and over`;
  if (min === ageMax) return `Age ${min}`;
  return `Ages ${min} to ${ageMax}`;
}

function rowPriceWords(row: PriceRow): string {
  const amount = amountOf(row);
  if (amount > 0) return formatPounds(amount);
  return row.kind === "tag" && row.tag === "donation" ? "Donation" : "Free";
}

/**
 * One plain line per price row for the activity card: "Ages 0 to 3: Free", "Ages 4 to 18: £10",
 * "Family: £5". A blank Youngest counts as 0. A single row with no ages is just its price.
 */
export function priceRowLines(rows: readonly PriceRow[]): string[] {
  const used = rows.filter((r) => r.kind === "tag" || r.ageMin !== null || r.ageMax !== null || r.price || r.remarks);
  if (used.length === 0) return ["Free"];
  const lines = used.map((row) => {
    const label =
      row.kind === "tag"
        ? priceTagLabel(row.tag, row.otherLabel)
        : ageRangeWords(row.ageMin, row.ageMax) || "All ages";
    const price = rowPriceWords(row);
    const remarks = row.remarks ? ` (${row.remarks})` : "";
    const isLoneDonation = row.kind === "tag" && row.tag === "donation" && price === "Donation";
    if (isLoneDonation) return `Donation${remarks}`;
    if (used.length === 1 && row.kind === "age" && label === "All ages") return `${price}${remarks}`;
    return `${label}: ${price}${remarks}`;
  });
  return lines;
}

/** The booking choice in words, shown on its own line: "Drop in", "Booking required" or "Booking recommended". */
export function bookingLabel(mode: BookingMode | undefined): string {
  return BOOKING_MODES.find((m) => m.id === (mode ?? "drop_in"))?.label ?? "Drop in";
}

export function legacyPriceFromRows(rows: readonly PriceRow[]): {
  kind: "free" | "paid" | "donation";
  amount: string | null;
  from: boolean;
} {
  const paid = rows.map(amountOf).filter((a) => a > 0);
  if (paid.length === 0) {
    const donation = rows.some((r) => r.kind === "tag" && r.tag === "donation");
    return { kind: donation ? "donation" : "free", amount: null, from: false };
  }
  const min = Math.min(...paid);
  return { kind: "paid", amount: String(min), from: new Set(paid).size > 1 };
}

/** Rows as the age-by-age price list shown on the activity page. */
export function priceRowsToAgeRules(rows: readonly PriceRow[]): AgeRule[] {
  return rows.map((row): AgeRule => {
    const note =
      row.kind === "tag"
        ? [priceTagLabel(row.tag, row.otherLabel), row.remarks].filter(Boolean).join(": ")
        : row.remarks || undefined;
    const range = {
      ...(row.ageMin !== null ? { minAge: row.ageMin } : {}),
      ...(row.ageMax !== null ? { maxAge: row.ageMax } : {}),
    };
    const amount = amountOf(row);
    return amount > 0
      ? { kind: "price", ...range, amount, currency: "GBP", ...(note ? { note } : {}) }
      : { kind: "free", ...range, ...(note ? { note } : {}) };
  });
}

export function emptyPriceRow(kind: "age" | "tag" = "age", tag?: PriceTag): PriceRow {
  return kind === "tag"
    ? { kind: "tag", tag, ageMin: null, ageMax: null, price: "", remarks: "" }
    : { kind: "age", ageMin: null, ageMax: null, price: "", remarks: "" };
}
