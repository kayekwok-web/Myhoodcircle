import assert from "node:assert/strict";
import { test } from "node:test";
import "./helpers.ts";
import { runSearch } from "../src/lib/crawler.ts";
import { appendEvent, dedupeKey, saveFoundContact, sourceKey, type ContactInput } from "../src/lib/contacts.ts";
import { sql } from "../src/lib/db.ts";
import type { SearchProvider } from "../src/lib/search-provider.ts";

function input(partial: Partial<ContactInput>): ContactInput {
  return {
    category: "organisation",
    name: "Example Org",
    contact: "",
    source_url: "https://example.org/events",
    event_description: "",
    notes: "",
    ...partial,
  };
}

async function rowsNamed(name: string) {
  return sql<{ id: string; contact: string; event_description: string }>(
    "select id, contact, event_description from contacts where lower(name) = $1 order by id",
    [name.toLowerCase()],
  );
}

test("appendEvent adds new events, skips repeats and never cuts one in half", () => {
  assert.equal(appendEvent("", ""), "");
  assert.equal(appendEvent("", "Fete on 14 June"), "Fete on 14 June");
  assert.equal(appendEvent("Fete on 14 June", ""), "Fete on 14 June");
  assert.equal(appendEvent("Fete on 14 June", "Carols on 20 December"), "Fete on 14 June; Carols on 20 December");
  assert.equal(appendEvent("Fete on 14 June; Carols on 20 December", "carols on 20 december"), "Fete on 14 June; Carols on 20 December");
  const long = "x".repeat(390);
  assert.equal(appendEvent(long, "Fair on 1 May"), long);
});

test("source keys use the registrable domain, or the account for social media links", () => {
  assert.equal(sourceKey("https://www.norfolk.gov.uk/events/winter"), "norfolk.gov.uk");
  assert.equal(sourceKey("https://events.norfolk.gov.uk/"), "norfolk.gov.uk");
  assert.equal(sourceKey("https://www.facebook.com/NorwichChoir/posts/1"), "facebook: @norwichchoir");
  assert.equal(sourceKey("not a url"), "");
  assert.equal(
    dedupeKey(input({ name: "Norfolk Council", source_url: "https://www.norfolk.gov.uk/a" })),
    dedupeKey(input({ name: " norfolk council ", source_url: "https://events.norfolk.gov.uk/b" })),
  );
  assert.notEqual(
    dedupeKey(input({ name: "Norfolk Council", source_url: "https://www.norfolk.gov.uk/a" })),
    dedupeKey(input({ name: "Norfolk Council", source_url: "https://www.other.org/a" })),
  );
  assert.equal(dedupeKey(input({ contact: "Info@Example.org" })), "c:info@example.org");
});

test("the same email is stored once and its events are appended", async () => {
  const first = await saveFoundContact(input({ name: "Hall Trust", contact: "info@halltrust.example", event_description: "Fete on 14 June" }));
  assert.equal(first.created, true);
  assert.equal(first.eventAdded, false);

  const second = await saveFoundContact(
    input({ name: "Hall Trust (renamed)", contact: "INFO@halltrust.example", event_description: "Carols on 20 December" }),
  );
  assert.equal(second.created, false);
  assert.equal(second.eventAdded, true);
  assert.equal(second.id, first.id);

  const repeat = await saveFoundContact(input({ name: "Hall Trust", contact: "info@halltrust.example", event_description: "Carols on 20 December" }));
  assert.equal(repeat.created, false);
  assert.equal(repeat.eventAdded, false);

  const noEvent = await saveFoundContact(input({ name: "Hall Trust", contact: "info@halltrust.example" }));
  assert.equal(noEvent.eventAdded, false);

  const rows = await rowsNamed("Hall Trust");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].event_description, "Fete on 14 June; Carols on 20 December");
  assert.equal((await rowsNamed("Hall Trust (renamed)")).length, 0);
});

test("a result with no email joins the contact with the same name from the same domain", async () => {
  const first = await saveFoundContact(
    input({ name: "Green Park Friends", contact: "hello@greenpark.example", source_url: "https://www.greenpark.example/about", event_description: "Picnic on 5 July" }),
  );
  assert.equal(first.created, true);

  const sameDomain = await saveFoundContact(
    input({ name: "green park friends", contact: "", source_url: "https://events.greenpark.example/winter", event_description: "Lantern walk on 12 December" }),
  );
  assert.equal(sameDomain.created, false);
  assert.equal(sameDomain.eventAdded, true);
  assert.equal(sameDomain.id, first.id);

  const rows = await rowsNamed("Green Park Friends");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].contact, "hello@greenpark.example");
  assert.equal(rows[0].event_description, "Picnic on 5 July; Lantern walk on 12 December");

  const otherDomain = await saveFoundContact(
    input({ name: "Green Park Friends", contact: "", source_url: "https://www.elsewhere.example/", event_description: "Quiz night" }),
  );
  assert.equal(otherDomain.created, true);
  assert.equal((await rowsNamed("Green Park Friends")).length, 2);
});

test("two no-email results with the same name and domain are one contact, different names are not", async () => {
  const a = await saveFoundContact(input({ name: "Riverside Club", source_url: "https://riverside.example/a", event_description: "Open day on 3 May" }));
  const b = await saveFoundContact(input({ name: "Riverside Club", source_url: "https://riverside.example/b", event_description: "Christmas fair on 6 December" }));
  const c = await saveFoundContact(input({ name: "Riverside Cafe", source_url: "https://riverside.example/c", event_description: "Tasting" }));
  assert.equal(a.created, true);
  assert.equal(b.created, false);
  assert.equal(b.id, a.id);
  assert.equal(c.created, true);
  const rows = await rowsNamed("Riverside Club");
  assert.equal(rows.length, 1);
  assert.equal(rows[0].event_description, "Open day on 3 May; Christmas fair on 6 December");
});

test("searching again appends new events from the same social account instead of adding a row", async () => {
  let snippet = "Winter market on 7 December at the green.";
  const provider: SearchProvider = {
    name: "brave",
    async search() {
      return [{ title: "Marsh Lane Market | Facebook", url: "https://www.facebook.com/MarshLaneMarket", snippet }];
    },
  };
  const first = await runSearch({ scope: "Marsh Lane", collect: "events", startIndex: 1, provider });
  assert.ok(first.ok && first.added === 1);
  assert.equal(first.ok && first.items[0].outcome, "added");

  snippet = "Our Christmas fair is on 1 December.";
  const second = await runSearch({ scope: "Marsh Lane", collect: "events", startIndex: 1, provider });
  assert.ok(second.ok);
  if (!second.ok) return;
  assert.equal(second.added, 0);
  assert.equal(second.items[0].outcome, "updated");

  const third = await runSearch({ scope: "Marsh Lane", collect: "events", startIndex: 1, provider });
  assert.ok(third.ok && third.added === 0);
  assert.equal(third.ok && third.items[0].outcome, "duplicate");

  const rows = await rowsNamed("Marsh Lane Market");
  assert.equal(rows.length, 1);
  assert.match(rows[0].event_description, /Winter market on 7 December/);
  assert.match(rows[0].event_description, /Christmas fair is on 1 December/);
});

test("a gov.uk Facebook result with no email joins the same account on a later search", async () => {
  let snippet = "Winter fair on 14 December at the hall.";
  const provider: SearchProvider = {
    name: "brave",
    async search() {
      return [{ title: "Breckland Council | Facebook", url: "https://www.facebook.com/BrecklandCouncil.gov.uk", snippet }];
    },
  };
  await runSearch({ scope: "Breckland", collect: "events", startIndex: 1, provider });
  snippet = "Carol concert on 21 December at the church.";
  const again = await runSearch({ scope: "Breckland", collect: "events", startIndex: 1, provider });
  assert.ok(again.ok && again.added === 0);
  const rows = await rowsNamed("Breckland Council");
  assert.equal(rows.length, 1);
  assert.match(rows[0].event_description, /Winter fair/);
  assert.match(rows[0].event_description, /Carol concert/);
});
