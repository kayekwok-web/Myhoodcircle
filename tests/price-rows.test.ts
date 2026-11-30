import assert from "node:assert/strict";
import { test } from "node:test";
import {
  legacyPriceFromRows,
  parsePriceRows,
  priceAndBookingLine,
  priceRowsToAgeRules,
} from "../src/lib/price-rows.ts";
import type { PriceRow } from "../src/lib/types.ts";

const row = (price: string, extra: Partial<PriceRow> = {}): PriceRow => ({
  kind: "age",
  ageMin: null,
  ageMax: null,
  price,
  remarks: "",
  ...extra,
});

test("card line: free, free with booking, paid with booking, drop in hidden", () => {
  assert.equal(priceAndBookingLine([], "drop_in"), "Free");
  assert.equal(priceAndBookingLine([row("")], "recommended"), "Free, Booking recommended");
  assert.equal(priceAndBookingLine([row("10")], "required"), "£10 Booking required");
  assert.equal(priceAndBookingLine([row("7.5")], "drop_in"), "£7.50");
});

test("card line with several prices and donations", () => {
  assert.equal(priceAndBookingLine([row("", { ageMax: 2 }), row("5", { ageMin: 3 })], "drop_in"), "Free–£5");
  assert.equal(priceAndBookingLine([row("3"), row("8")], "required"), "£3–£8 Booking required");
  const donation: PriceRow = { kind: "tag", tag: "donation", ageMin: null, ageMax: null, price: "", remarks: "" };
  assert.equal(priceAndBookingLine([donation], "drop_in"), "Donation");
});

test("price rows are validated", () => {
  assert.equal(parsePriceRows([{ kind: "tag", tag: "other", price: "" }]).ok, false, "Other needs text");
  assert.equal(parsePriceRows([{ kind: "age", ageMin: 9, ageMax: 3 }]).ok, false);
  assert.equal(parsePriceRows([{ kind: "age", price: "abc" }]).ok, false);
  assert.equal(parsePriceRows([{ kind: "tag", tag: "nope" }]).ok, false);
  const ok = parsePriceRows([
    { kind: "age", ageMin: "", ageMax: 17, price: "£4.50", remarks: " includes 1 drink " },
    { kind: "tag", tag: "other", otherLabel: "Carers", price: "0" },
  ]);
  assert.ok(ok.ok);
  if (ok.ok) {
    assert.equal(ok.rows[0].price, "4.5");
    assert.equal(ok.rows[0].ageMin, null);
    assert.equal(ok.rows[0].remarks, "includes 1 drink");
    assert.equal(ok.rows[1].price, "");
  }
});

test("rows keep working as the legacy price and the age list", () => {
  assert.deepEqual(legacyPriceFromRows([row("3"), row("8")]), { kind: "paid", amount: "3", from: true });
  assert.equal(legacyPriceFromRows([]).kind, "free");
  const rules = priceRowsToAgeRules([row("", { ageMax: 2, remarks: "Parents free" }), row("5", { ageMin: 3 })]);
  assert.deepEqual(rules[0], { kind: "free", maxAge: 2, note: "Parents free" });
  assert.deepEqual(rules[1], { kind: "price", minAge: 3, amount: 5, currency: "GBP" });
});
