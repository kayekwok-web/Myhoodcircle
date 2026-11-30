import assert from "node:assert/strict";
import { test } from "node:test";
import { EMPTY_ACTIVITY_FORM, reuseTemplate } from "../src/lib/activity-form.ts";
import { parseActivityBody } from "../src/lib/activity-input.ts";
import {
  CONFIRM_REAL_TEXT,
  DETAILS_PLACEHOLDER,
  HIGHLIGHTS_PLACEHOLDER,
  REPEAT_YEAR_END_TIP,
  VALIDATION,
} from "../src/lib/activity-spec.ts";

const base = {
  name: "Sunday hoops",
  categoryId: "cat-community",
  pins: [{ label: "Hall", lat: 52.6, lng: 1.2 }],
  startsAt: "2027-05-02T10:00:00Z",
  endsAt: "2027-05-02T12:00:00Z",
};

function ok(body: Record<string, unknown>, draft = false) {
  const result = parseActivityBody({ ...base, ...body }, { draft });
  assert.ok(result.ok, result.ok ? "" : result.error);
  return result.ok ? result.value : (undefined as never);
}

function fails(body: Record<string, unknown>, draft = false): string {
  const result = parseActivityBody({ ...base, ...body }, { draft });
  assert.equal(result.ok, false);
  return result.ok ? "" : result.error;
}

test("a single activity needs an end later than its start; drafts may be incomplete", () => {
  assert.equal(fails({ endsAt: null }), "Please choose an end date and time.");
  assert.equal(parseActivityBody({ ...base, endsAt: null }, { draft: true }).ok, true);
  assert.ok(fails({ endsAt: "2027-05-02T09:00:00Z" }).length > 0);
});

test("highlights are capped at 100 characters", () => {
  assert.equal(ok({ highlights: "  Free refreshments  " }).highlights, "Free refreshments");
  assert.ok(fails({ highlights: "x".repeat(101) }).includes("Highlights"));
});

test("pins keep their scope, address and their own coordinates", () => {
  const value = ok({
    pins: [
      { label: "Hall", lat: 52.6, lng: 1.2, scope: "public", address: "1 High St", type: "entrance" },
      { label: "Car park", lat: 52.61, lng: 1.21, scope: "saved", type: "parking" },
      { label: "Stall 4", lat: 52.62, lng: 1.22 },
    ],
  });
  assert.deepEqual(
    value.pins.map((p) => [p.label, p.scope, p.lat]),
    [
      ["Hall", "public", 52.6],
      ["Car park", "saved", 52.61],
      ["Stall 4", "activity", 52.62],
    ],
  );
  assert.equal(value.pins[0].address, "1 High St");
});

test("map point messages match the spec", () => {
  assert.equal(fails({ pins: [] }), "Please choose a location.");
  assert.equal(fails({ pins: [{ label: " ", lat: 52.6, lng: 1.2 }] }), "Please add a name for this map point.");
  assert.equal(fails({ pins: [{ label: "Hall", lat: 999, lng: 1.2 }] }), "Please select a valid location on the map.");
});

test("price rows set the legacy price and booking mode defaults to drop in", () => {
  const free = ok({});
  assert.equal(free.bookingMode, "drop_in");
  assert.deepEqual(free.priceRows, []);

  const paid = ok({
    bookingMode: "required",
    priceRows: [{ kind: "age", ageMin: 5, ageMax: 11, price: "10", remarks: "Includes 1 drink" }],
  });
  assert.equal(paid.bookingMode, "required");
  assert.equal(paid.priceRows.length, 1);
  assert.ok(fails({ bookingMode: "maybe" }).length > 0);
  assert.ok(fails({ priceRows: [{ kind: "tag", tag: "other", price: "3" }] }).includes("Other"));
});

test("location tags are filtered to the known list", () => {
  const value = ok({ locationTags: ["wheelchair", "free_parking"], locationTagsOther: "Near the pond" });
  assert.deepEqual(value.locationTags, ["wheelchair", "free_parking"]);
  assert.ok(fails({ locationTags: ["made_up"] }).length > 0);
  assert.equal(value.locationTagsOther, "Near the pond");
});

test("a master schedule pattern is parsed and bad patterns are refused", () => {
  const value = ok({ pattern: { kind: "day_of_month", day: 31 } });
  assert.equal(value.recurrence?.kind, "day_of_month");
  const nth = ok({ pattern: { kind: "nth_weekday", nth: "last", weekday: "friday" } });
  assert.equal(nth.recurrence?.kind, "nth_weekday");
  assert.ok(fails({ pattern: { kind: "day_of_month", day: 32 } }).length > 0);
  assert.ok(fails({ pattern: { kind: "day_of_month", day: 30, month: 2 } }).length > 0);
});

test("occurrence changes are kept apart from the master schedule", () => {
  const value = ok({
    pattern: { kind: "every", interval: 1, unit: "week" },
    skipDates: ["2027-05-09"],
    occurrenceChanges: [
      { kind: "add", id: "extra1", startsAt: "2027-05-12T10:00:00Z", endsAt: "2027-05-12T11:00:00Z" },
    ],
  });
  assert.equal(value.occurrenceChanges.length, 1);
  assert.deepEqual(value.recurrenceSkip, ["2027-05-09"]);
});

test("contact keeps address and the new default order", () => {
  const value = ok({ contact: { phone: "01234", address: "1 High St", hideAddress: true } });
  assert.equal(value.contact.address, "1 High St");
  assert.equal(value.contact.hideAddress, true);
});

test("copying an activity keeps its points, price rows and tags but not who posts it", () => {
  const source = {
    ...EMPTY_ACTIVITY_FORM,
    organiserProfileId: "p1",
    couponId: "c1",
    pins: [
      { ...EMPTY_ACTIVITY_FORM.pins[0], label: "Hall", lat: 52.6, lng: 1.2 },
      { ...EMPTY_ACTIVITY_FORM.pins[0], label: "Side door", lat: 52.61, lng: 1.21 },
    ],
    locationTags: ["parking" as const],
  };
  const { form } = reuseTemplate(source);
  assert.equal(form.organiserProfileId, "");
  assert.equal(form.couponId, "");
  assert.deepEqual(form.pins.map((p) => [p.label, p.lat, p.lng]), [["Hall", 52.6, 1.2], ["Side door", 52.61, 1.21]]);
  assert.deepEqual(form.locationTags, ["parking"]);
  form.pins[0].lat = 0;
  assert.equal(source.pins[0].lat, 52.6);
});

test("booking accepts a link or a phone number, and only when booking is needed", () => {
  const link = ok({ bookingMode: "required", bookingUrl: "example.com/book" });
  assert.equal(link.bookingUrl, "https://example.com/book");
  assert.equal(link.bookingPhone, "");
  const phone = ok({ bookingMode: "recommended", bookingUrl: "01603 123 456" });
  assert.equal(phone.bookingUrl, "");
  assert.equal(phone.bookingPhone, "01603 123 456");
  assert.equal(ok({ bookingMode: "required", bookingUrl: "+44 (0)1603 123456" }).bookingPhone, "+44 (0)1603 123456");
  assert.ok(fails({ bookingMode: "required", bookingUrl: "javascript:alert(1)" }).includes("link or a phone number"));
  const dropIn = ok({ bookingMode: "drop_in", bookingUrl: "https://example.com/book" });
  assert.equal(dropIn.bookingUrl, "");
  assert.equal(dropIn.bookingPhone, "");
});

test("the place gets an optional detail, and contact links are cleaned", () => {
  assert.equal(ok({ locationDetail: "  Football Pitch A, Room 201 " }).locationDetail, "Football Pitch A, Room 201");
  assert.equal(ok({}).locationDetail, "");
  const value = ok({
    contact: { name: "Events team", email: "Hello@Example.com", links: ["instagram.com/hood", " ", "instagram.com/hood", "https://example.org"] },
  });
  assert.deepEqual(value.contact.links, ["https://instagram.com/hood", "https://example.org/"]);
  assert.ok(fails({ contact: { links: ["javascript:alert(1)"] } }).includes("web address"));
});

test("the activity details are limited by words, not characters", () => {
  const fits = Array.from({ length: 2000 }, () => "word").join(" ");
  assert.equal(ok({ description: fits }).description.length, fits.length);
  assert.ok(fails({ description: `${fits} extra` }).includes("2000 words"));
});

test("the form copy keeps the activity details placeholders and messages from the spec", () => {
  assert.equal(
    HIGHLIGHTS_PLACEHOLDER,
    "e.g. Live Jazz, beginners welcome or any important updates (max 100 characters). ",
  );
  assert.equal(DETAILS_PLACEHOLDER, "Tell us more about your activity. (max 2000 words)");
  assert.equal(VALIDATION.title, "Please add a title.");
  assert.equal(VALIDATION.endBeforeStart, "The end time must be after the start time.");
  assert.equal(VALIDATION.location, "Please choose a location.");
  assert.equal(REPEAT_YEAR_END_TIP, "Repeat events can run for up to end of year.");
  assert.equal(CONFIRM_REAL_TEXT, "I confirm this activity is real and I have the right to post it.");
});
