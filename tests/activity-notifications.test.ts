import assert from "node:assert/strict";
import { test } from "node:test";
import { significantChanges, describeChanges, savedCountPrompt, type ChangeSnapshot } from "../src/lib/activity-changes.ts";
import { parseActivityBody } from "../src/lib/activity-input.ts";
import { countSavers, notifySavers } from "../src/lib/saver-notifications.ts";
import { insertUser, makeDb, type TestDb } from "./helpers/db.ts";

const ctx = { baseUrl: "https://mhc.test", operatorName: "Test Operator" };
const snap: ChangeSnapshot = {
  startsAt: "2027-05-01T10:00:00.000Z",
  endsAt: null,
  allDay: false,
  recurrence: null,
  recurrenceEndsOn: null,
  recurrenceCount: null,
  recurrenceSkip: [],
  locationLabel: "Town hall",
  pins: [{ label: "Entrance", lat: 52.6, lng: 1.2, type: "entrance" }],
};

test("only time and place changes are significant", () => {
  assert.deepEqual(significantChanges(snap, { ...snap }), []);
  assert.deepEqual(significantChanges(snap, { ...snap, startsAt: "2027-05-02T10:00:00.000Z" }), ["time"]);
  assert.deepEqual(significantChanges(snap, { ...snap, startsAt: "2027-05-01T11:00:00+01:00" }), []);
  assert.deepEqual(significantChanges(snap, { ...snap, recurrenceSkip: ["2027-06-01"] }), ["time"]);
  assert.deepEqual(significantChanges(snap, { ...snap, locationLabel: "Library" }), ["place"]);
  assert.deepEqual(
    significantChanges(snap, { ...snap, pins: [{ ...snap.pins[0], lat: 52.7 }], allDay: true }),
    ["time", "place"],
  );
  assert.deepEqual(describeChanges(["time", "place"]), ["the date or time", "the location"]);
  assert.match(savedCountPrompt(1), /^1 person saved/);
  assert.match(savedCountPrompt(3), /^3 people saved/);
});

test("saver notifications: in-app for edits, plus a queued email for cancellations", async () => {
  const db: TestDb = await makeDb();
  try {
    const owner = await insertUser(db, "o@example.com");
    const fan1 = await insertUser(db, "fan1@example.com");
    const fan2 = await insertUser(db, "fan2@example.com");
    const blocked = await insertUser(db, "blocked@example.com");
    const activityId = "11111111-1111-1111-1111-111111111111";
    for (const u of [owner, fan1, fan2, blocked]) {
      await db.query(`insert into activity_likes (user_id, activity_id) values ($1, $2)`, [u, activityId]);
    }
    await db.query(`insert into email_address_status (email, status, reason) values ('blocked@example.com', 'failed', 'bounce')`);
    assert.equal(await countSavers(db, activityId), 4);

    const edit = await notifySavers(db, {
      activityId, slug: "walk", title: "Walk", cancelled: false, changes: ["the date or time"], actorUserId: owner, ctx,
    });
    assert.deepEqual(edit, { notified: 3, emailed: 0 });
    assert.equal((await db.query(`select 1 from email_queue`)).length, 0);

    const cancel = await notifySavers(db, {
      activityId, slug: "walk", title: "Walk", cancelled: true, changes: [], actorUserId: owner, ctx,
    });
    assert.deepEqual(cancel, { notified: 3, emailed: 2 });
    const again = await notifySavers(db, {
      activityId, slug: "walk", title: "Walk", cancelled: true, changes: [], actorUserId: owner, ctx,
    });
    assert.equal(again.emailed, 0);
    const to = (await db.query<{ to_email: string }>(`select to_email from email_queue order by to_email`)).map((r) => r.to_email);
    assert.deepEqual(to, ["fan1@example.com", "fan2@example.com"]);
  } finally {
    await db.close();
  }
});

const pin = { label: "Hall", lat: 52.6, lng: 1.2 };

test("drafts relax only the completeness rules", () => {
  assert.equal(parseActivityBody({}, { draft: false }).ok, false);
  assert.equal(parseActivityBody({ description: "just an idea" }, { draft: true }).ok, true);
  assert.equal(parseActivityBody({ name: "x".repeat(81) }, { draft: true }).ok, false);
  assert.equal(parseActivityBody({ pins: [{ label: "Bad", lat: 999, lng: 0 }] }, { draft: true }).ok, false);
  assert.equal(parseActivityBody({ contact: { email: "nope" } }, { draft: true }).ok, false);
  assert.equal(parseActivityBody({ bookingUrl: "javascript:alert(1)" }, { draft: true }).ok, false);
});

test("a complete activity parses; contact email is hidden by default; many points are allowed", () => {
  const result = parseActivityBody(
    {
      name: "  Park walk ",
      categoryId: "cat-nature",
      pins: Array.from({ length: 12 }, (_, i) => ({ ...pin, label: `Point ${i}`, type: "meeting_point" })),
      startsAt: "2027-05-01T10:00:00Z",
      endsAt: "2027-05-01T12:00:00Z",
      contact: { email: "Hi@Example.com", phone: "01234" },
    },
    { draft: false },
  );
  assert.ok(result.ok);
  if (!result.ok) return;
  assert.equal(result.value.name, "Park walk");
  assert.equal(result.value.pins.length, 12);
  assert.equal(result.value.contact.email, "hi@example.com");
  assert.equal(result.value.contact.hideEmail, true);
  assert.equal(result.value.contact.hidePhone, false);
});

test("recurrence has no 2-year cap: a long weekly series is accepted", () => {
  const result = parseActivityBody(
    {
      name: "Weekly",
      categoryId: "cat-community",
      pins: [pin],
      startsAt: "2027-05-03T10:00:00Z",
      repeat: "weekly",
      repeatWeekdays: [1],
      repeatUntil: "2032-05-03",
    },
    { draft: false },
  );
  assert.ok(result.ok, result.ok ? "" : result.error);
});
