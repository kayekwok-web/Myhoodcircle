import assert from "node:assert/strict";
import { test } from "node:test";
import "./helpers.ts";
import { buildQuery, runSearch } from "../src/lib/crawler.ts";
import { listContacts } from "../src/lib/contacts.ts";
import { getSearchProvider, type SearchProvider } from "../src/lib/search-provider.ts";

const fake: SearchProvider = {
  name: "google",
  async search() {
    return [
      { title: "Norwich Choir | Facebook", url: "https://www.facebook.com/NorwichChoir", snippet: "Concerts. Our spring concert is on 12 May at the hall." },
      { title: "Internal thing", url: "http://127.0.0.1/admin", snippet: "" },
      { title: "Metadata", url: "http://169.254.169.254/latest/meta-data", snippet: "" },
    ];
  },
};

test("provider is not configured without a key; a key alone selects Brave, key plus engine selects Google", () => {
  assert.equal(getSearchProvider({}).configured, false);
  const brave = getSearchProvider({ OUTREACH_SEARCH_API_KEY: "k" });
  assert.equal(brave.configured && brave.provider.name, "brave");
  const google = getSearchProvider({ OUTREACH_SEARCH_API_KEY: "k", OUTREACH_SEARCH_ENGINE_ID: "cx" });
  assert.equal(google.configured && google.provider.name, "google");
});

test("search without a provider reports it is not configured", async () => {
  delete process.env.OUTREACH_SEARCH_API_KEY;
  const out = await runSearch({ scope: "London", collect: "", startIndex: 1 });
  assert.deepEqual(out, { ok: false, error: "Search provider not configured." });
});

test("social results keep only the account name; internal URLs are never fetched but are still recorded", async () => {
  const out = await runSearch({ scope: "Norwich choirs", collect: "contact email and upcoming events", startIndex: 1, provider: fake });
  assert.ok(out.ok);
  if (!out.ok) return;
  assert.equal(out.items.length, 3);
  const social = out.items.find((i) => i.category === "social");
  assert.equal(social?.contact, "Facebook: @NorwichChoir");
  assert.match(social?.note ?? "", /not opened/);
  assert.match(social?.event ?? "", /spring concert/);
  const internal = out.items.filter((i) => i.category !== "social");
  assert.ok(internal.every((i) => i.contact === "" && /not read/i.test(i.note)));
  const again = await runSearch({ scope: "Norwich choirs", collect: "", startIndex: 1, provider: fake });
  assert.ok(again.ok && again.added === 0, "duplicates are not added twice");
  const stored = await listContacts({ onlySocial: true });
  assert.equal(stored.total, 1);
});

test("a social media result whose link contains gov.uk is saved as government with no contact email", async () => {
  const govFacebook: SearchProvider = {
    name: "brave",
    async search() {
      return [
        { title: "Norfolk Council | Facebook", url: "https://www.facebook.com/NorfolkCouncil.gov.uk", snippet: "Winter fair on 14 December at the hall." },
        { title: "Local Choir | Facebook", url: "https://www.facebook.com/LocalChoir", snippet: "" },
      ];
    },
  };
  const out = await runSearch({ scope: "Norfolk events", collect: "events", startIndex: 1, provider: govFacebook });
  assert.ok(out.ok);
  if (!out.ok) return;
  const gov = out.items.find((i) => i.name === "Norfolk Council");
  assert.equal(gov?.category, "government");
  assert.equal(gov?.contact, "");
  assert.match(gov?.note ?? "", /contains gov\.uk/);
  assert.match(gov?.note ?? "", /not opened/);
  assert.match(gov?.event ?? "", /Winter fair/);
  const choir = out.items.find((i) => i.name === "Local Choir");
  assert.equal(choir?.category, "social");
  assert.equal(choir?.contact, "Facebook: @LocalChoir");
});

test("query builder keeps the scope and adds events only when asked", () => {
  assert.equal(buildQuery("London", ""), "London contact email");
  assert.equal(buildQuery("London", "note upcoming events"), "London contact email events");
});
