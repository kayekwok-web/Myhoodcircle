import assert from "node:assert/strict";
import { test } from "node:test";
import {
  resolvePinLocations,
  deletePersonalLocation,
  listPersonalLocations,
  saveLocation,
  searchLocations,
  searchStoredLocations,
  updatePersonalLocation,
  type LocationHit,
} from "../src/lib/location-db.ts";
import { insertUser, makeDb } from "./helpers/db.ts";

const osmHit = (label: string, osmId: string, lat = 52.6, lng = 1.2): LocationHit => ({
  label,
  address: `${label}, Norwich, NR1 1AA`,
  postcode: "NR1 1AA",
  lat,
  lng,
  kind: "cafe",
  source: "osm",
  scope: "public",
  osmId,
});

function outsideSpy(hits: LocationHit[]) {
  const calls: string[] = [];
  return {
    calls,
    outside: async (q: string) => {
      calls.push(q);
      return hits;
    },
  };
}

test("search looks in our own database first and does not call the outside service", async () => {
  const db = await makeDb();
  const spy = outsideSpy([osmHit("Outside Cafe", "node/1")]);
  const { results, queriedOutside } = await searchLocations(db, {
    query: "cromer pier",
    userId: null,
    outside: spy.outside,
  });
  assert.equal(queriedOutside, false);
  assert.deepEqual(spy.calls, []);
  assert.equal(results[0].label, "Cromer Pier");
  await db.close();
});

test("search matches partial names, postcodes with or without a space, any case", async () => {
  const db = await makeDb();
  await saveLocation(db, {
    label: "St Mary's Hall",
    address: "12 Church Street, Wymondham",
    postcode: "NR18 0PH",
    lat: 52.57,
    lng: 1.11,
    source: "user",
    scope: "public",
  });
  for (const q of ["mary", "CHURCH STREET", "nr18 0ph", "NR180PH", "hall wymondham"]) {
    const hits = await searchStoredLocations(db, q, null);
    assert.ok(hits.some((h) => h.label === "St Mary's Hall"), `finds it by "${q}"`);
  }
  assert.equal((await searchStoredLocations(db, "zzzz nothing", null)).length, 0);
  await db.close();
});

test("the outside service is used only when nothing matches, then its pick is stored once", async () => {
  const db = await makeDb();
  const spy = outsideSpy([osmHit("Blue Door Cafe", "node/42")]);
  const first = await searchLocations(db, { query: "blue door cafe", userId: null, outside: spy.outside });
  assert.equal(first.queriedOutside, true);
  assert.equal(first.results[0].source, "osm");

  const saved = await saveLocation(db, { ...first.results[0], source: "osm", scope: "public" });
  assert.ok(saved.ok && saved.created);
  const again = await saveLocation(db, { ...first.results[0], source: "osm", scope: "public" });
  assert.ok(again.ok && !again.created, "the same outside place is not stored twice");
  assert.equal(again.ok && saved.ok && again.location.id, saved.ok && saved.location.id);

  const second = await searchLocations(db, { query: "blue door cafe", userId: null, outside: spy.outside });
  assert.equal(second.queriedOutside, false, "now found locally");
  assert.equal(spy.calls.length, 1);
  await db.close();
});

test("asking for more online results adds outside matches without repeating stored ones", async () => {
  const db = await makeDb();
  await saveLocation(db, { ...osmHit("Blue Door Cafe", "node/42"), source: "osm", scope: "public" });
  const spy = outsideSpy([osmHit("Blue Door Cafe", "node/42"), osmHit("Blue Door Cafe Two", "node/43", 52.7, 1.3)]);
  const { results } = await searchLocations(db, {
    query: "blue door",
    userId: null,
    outside: spy.outside,
    moreOnline: true,
  });
  assert.deepEqual(results.map((r) => r.label), ["Blue Door Cafe", "Blue Door Cafe Two"]);
  await db.close();
});

test("the same name at the same spot is not duplicated, but a different spot is a different place", async () => {
  const db = await makeDb();
  const owner = await insertUser(db);
  const base = { label: "Sunday Hoops Court", lat: 52.5, lng: 1.1, source: "user" as const, scope: "personal" as const, ownerUserId: owner };
  const a = await saveLocation(db, base);
  const b = await saveLocation(db, { ...base, lat: 52.50001 });
  const c = await saveLocation(db, { ...base, lat: 52.9 });
  assert.ok(a.ok && b.ok && c.ok);
  if (a.ok && b.ok && c.ok) {
    assert.equal(a.location.id, b.location.id);
    assert.notEqual(a.location.id, c.location.id);
  }
  await db.close();
});

test("personal places are only visible to their owner; public ones to everyone", async () => {
  const db = await makeDb();
  const owner = await insertUser(db);
  const other = await insertUser(db);
  await saveLocation(db, { label: "My Secret Orchard", lat: 52.5, lng: 1.1, source: "user", scope: "personal", ownerUserId: owner });
  await saveLocation(db, { label: "Shared Orchard Hall", lat: 52.6, lng: 1.2, source: "user", scope: "public" });
  assert.equal((await searchStoredLocations(db, "orchard", owner)).length, 2);
  const seenByOther = await searchStoredLocations(db, "orchard", other);
  assert.deepEqual(seenByOther.map((h) => h.label), ["Shared Orchard Hall"]);
  assert.equal((await searchStoredLocations(db, "orchard", null)).length, 1);
  await db.close();
});

test("invalid places are refused", async () => {
  const db = await makeDb();
  const noName = await saveLocation(db, { label: " ", lat: 52, lng: 1, source: "user", scope: "public" });
  assert.equal(noName.ok, false);
  const badCoords = await saveLocation(db, { label: "Nowhere", lat: 0, lng: 0, source: "user", scope: "public" });
  assert.equal(!badCoords.ok && badCoords.error, "Please select a valid location on the map.");
  const noOwner = await saveLocation(db, { label: "Mine", lat: 52, lng: 1, source: "user", scope: "personal" });
  assert.equal(noOwner.ok, false);
  await db.close();
});

test("a nudged point keeps its own coordinates and never moves the shared place", async () => {
  const db = await makeDb();
  const user = await insertUser(db, "pins@example.com");
  const shared = await saveLocation(db, {
    label: "Town Hall",
    address: "Market Place, Wymondham",
    lat: 52.5704,
    lng: 1.1074,
    source: "user",
    scope: "public",
    ownerUserId: user,
  });
  assert.ok(shared.ok);
  const [pin] = await resolvePinLocations(db, user, [
    {
      label: "Town Hall",
      address: "Market Place, Wymondham",
      lat: 52.5711,
      lng: 1.1081,
      scope: "public",
      locationId: shared.location.id,
    },
  ]);
  assert.equal(pin.locationId, shared.location.id);
  assert.equal(pin.lat, 52.5711);
  assert.equal(pin.lng, 1.1081);
  const rows = await db.query<{ lat: number; lng: number }>("select lat, lng from saved_places where id::text = $1", [
    shared.location.id,
  ]);
  assert.equal(Number(rows[0].lat), 52.5704);
  assert.equal(Number(rows[0].lng), 1.1074);
});

test("points are linked by scope: activity-only is never stored, saved is private, public is shared, none duplicate", async () => {
  const db = await makeDb();
  const owner = await insertUser(db, "owner@example.com");
  const other = await insertUser(db, "other@example.com");
  const base = { address: "1 High St", lat: 52.6, lng: 1.2 };
  const before = Number((await db.query<{ n: string }>("select count(*)::text as n from saved_places"))[0].n);
  const pins = await resolvePinLocations(db, owner, [
    { ...base, label: "Side gate", scope: "activity" as const },
    { ...base, label: "Car park", scope: "saved" as const },
    { ...base, label: "Hall", scope: "public" as const, lat: 52.61 },
  ]);
  assert.equal(pins[0].locationId, null);
  assert.ok(pins[1].locationId);
  assert.ok(pins[2].locationId);

  const again = await resolvePinLocations(db, owner, [
    { ...base, label: "Car park", scope: "saved" as const },
    { ...base, label: "Hall", scope: "public" as const, lat: 52.61 },
  ]);
  assert.equal(again[0].locationId, pins[1].locationId);
  assert.equal(again[1].locationId, pins[2].locationId);

  const count = await db.query<{ n: string }>("select count(*)::text as n from saved_places");
  assert.equal(Number(count[0].n), before + 2);

  assert.equal((await searchStoredLocations(db, "Car park", other)).length, 0);
  assert.equal((await searchStoredLocations(db, "Hall", other)).length, 1);
  assert.equal((await searchStoredLocations(db, "Car park", owner)).length, 1);
  assert.equal((await searchStoredLocations(db, "Side gate", owner)).length, 0);
  await db.close();
});

test("an owner can list, rename and delete their own saved pins, and nobody else's", async () => {
  const db = await makeDb();
  const owner = await insertUser(db);
  const other = await insertUser(db);
  const mine = await saveLocation(db, {
    label: "East parking entrance",
    address: "Side road",
    postcode: "NR1 1AA",
    lat: 52.5,
    lng: 1.1,
    source: "user",
    scope: "personal",
    ownerUserId: owner,
  });
  const theirs = await saveLocation(db, {
    label: "Their gate",
    lat: 52.4,
    lng: 1.0,
    source: "user",
    scope: "personal",
    ownerUserId: other,
  });
  const shared = await saveLocation(db, {
    label: "Town Hall",
    lat: 52.57,
    lng: 1.1,
    source: "user",
    scope: "public",
  });
  assert.ok(mine.ok && theirs.ok && shared.ok);
  if (!mine.ok || !theirs.ok || !shared.ok) return;

  assert.deepEqual((await listPersonalLocations(db, owner)).map((p) => p.label), ["East parking entrance"]);

  const renamed = await updatePersonalLocation(db, owner, mine.location.id ?? "", {
    label: "West parking entrance",
    address: "Other road",
    postcode: "NR2 2BB",
  });
  assert.ok(renamed.ok);
  if (renamed.ok) {
    assert.equal(renamed.location.label, "West parking entrance");
    assert.equal(renamed.location.address, "Other road");
    assert.equal(renamed.location.postcode, "NR2 2BB");
  }
  assert.equal((await updatePersonalLocation(db, other, mine.location.id ?? "", { label: "Stolen" })).ok, false);
  assert.equal((await updatePersonalLocation(db, owner, shared.location.id ?? "", { label: "Stolen hall" })).ok, false);
  assert.equal((await updatePersonalLocation(db, owner, mine.location.id ?? "", { label: " " })).ok, false);

  assert.equal((await deletePersonalLocation(db, other, mine.location.id ?? "")).ok, false);
  assert.equal((await deletePersonalLocation(db, owner, shared.location.id ?? "")).ok, false);
  assert.equal((await deletePersonalLocation(db, owner, mine.location.id ?? "")).ok, true);
  assert.equal((await listPersonalLocations(db, owner)).length, 0);
  assert.equal((await listPersonalLocations(db, other)).length, 1);
  await db.close();
});
