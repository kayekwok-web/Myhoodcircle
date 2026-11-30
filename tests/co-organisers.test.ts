import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { applyCoOrganiserEdit, activityFormToBody, EMPTY_ACTIVITY_FORM } from "../src/lib/activity-form.ts";
import {
  acceptInvite,
  activityRole,
  canDo,
  declineInvite,
  inviteCoOrganiser,
  inviteToken,
  listCoOrganisers,
  readInviteToken,
  removeCoOrganiser,
} from "../src/lib/co-organisers.ts";
import { insertUser, makeDb, type TestDb } from "./helpers/db.ts";

let db: TestDb;
const ctx = { baseUrl: "https://mhc.test", operatorName: "Test Operator" };
const secret = "unit-test-secret";

before(async () => {
  db = await makeDb();
});
after(async () => {
  await db.close();
});

async function activityFor(owner: string, name = "Parkrun"): Promise<string> {
  const rows = await db.query<{ id: string }>(
    `insert into user_activities (slug, name, organisation_name, owner_user_id)
     values ($1, $2, 'Org', $3) returning id`,
    [`${name.toLowerCase()}-${Math.random().toString(36).slice(2, 8)}`, name, owner],
  );
  return rows[0].id;
}

test("co-organisers may edit and cancel but never delete, invite, re-assign or touch coupons", () => {
  assert.equal(canDo("co_organiser", "editContent"), true);
  assert.equal(canDo("co_organiser", "cancel"), true);
  assert.equal(canDo("co_organiser", "delete"), false);
  assert.equal(canDo("co_organiser", "invite"), false);
  assert.equal(canDo("co_organiser", "changeOrganiserProfile"), false);
  assert.equal(canDo("co_organiser", "touchCoupons"), false);
  assert.equal(canDo("owner", "delete"), true);
  assert.equal(canDo(null, "editContent"), false);
});

test("a co-organiser's body changes only the allowed fields", () => {
  const existing = activityFormToBody(
    {
      ...EMPTY_ACTIVITY_FORM,
      name: "Owner title",
      categoryId: "cat-sport",
      description: "old",
      organiserProfileId: "profile-1",
      priceRows: [{ kind: "age" as const, ageMin: null, ageMax: null, price: "5", remarks: "" }],
      bookingUrl: "https://example.com/book",
      couponId: "coupon-1",
    },
    { draft: false, includeCoupon: true },
  );
  const incoming = {
    ...existing,
    name: "Hijacked",
    categoryId: "cat-food",
    description: "new description",
    organiserProfileId: "someone-else",
    priceRows: [],
    bookingUrl: "https://evil.example",
    couponId: "coupon-2",
    draft: true,
    locationLabel: "New hall",
  };
  const merged = applyCoOrganiserEdit(existing, incoming);
  assert.equal(merged.description, "new description");
  assert.equal(merged.locationLabel, "New hall");
  assert.equal(merged.name, "Owner title");
  assert.equal(merged.categoryId, "cat-sport");
  assert.equal(merged.organiserProfileId, "profile-1");
  assert.equal(merged.priceRows.length, 1);
  assert.equal(merged.bookingUrl, "https://example.com/book");
  assert.equal(merged.couponId, "coupon-1");
  assert.equal(merged.draft, false);
});

test("invite, accept with the invited email, then the role is co_organiser", async () => {
  const owner = await insertUser(db, "owner@example.com", "Olive Owner");
  const friend = await insertUser(db, "friend@example.com", "Fred Friend");
  const activity = await activityFor(owner);

  const result = await inviteCoOrganiser(db, {
    activityId: activity,
    ownerUserId: owner,
    inviterName: "Olive",
    email: " Friend@Example.com ",
    secret,
    ctx,
  });
  assert.ok(result.ok);
  if (!result.ok) return;
  assert.equal(result.hasAccount, true);
  assert.match(result.acceptUrl, /^https:\/\/mhc\.test\/invite\/co-organiser\//);

  const queued = await db.query<{ to_email: string; kind: string }>(
    `select to_email, kind from email_queue where kind = 'coorg_invite'`,
  );
  assert.deepEqual(queued, [{ to_email: "friend@example.com", kind: "coorg_invite" }]);

  assert.equal(await activityRole(db, activity, friend), null);
  assert.deepEqual((await listCoOrganisers(db, activity)).map((c) => c.status), ["pending"]);

  const token = result.acceptUrl.split("/").pop() as string;
  assert.equal(readInviteToken(token, secret), result.id);
  assert.equal(readInviteToken(token, "wrong-secret"), null);
  assert.equal(readInviteToken(inviteToken(result.id, secret) + "x", secret), null);

  const accepted = await acceptInvite(db, result.id, friend);
  assert.ok(accepted.ok);
  assert.equal(await activityRole(db, activity, friend), "co_organiser");
  assert.equal(await activityRole(db, activity, owner), "owner");
  assert.deepEqual((await listCoOrganisers(db, activity)).map((c) => c.status), ["accepted"]);
});

test("someone else cannot accept an invitation meant for another email", async () => {
  const owner = await insertUser(db);
  const stranger = await insertUser(db, "stranger@example.com");
  const activity = await activityFor(owner, "Choir");
  const invite = await inviteCoOrganiser(db, {
    activityId: activity,
    ownerUserId: owner,
    inviterName: "Owner",
    email: "invitee@example.com",
    secret,
    ctx,
  });
  assert.ok(invite.ok);
  if (!invite.ok) return;
  const attempt = await acceptInvite(db, invite.id, stranger);
  assert.equal(attempt.ok, false);
  if (!attempt.ok) assert.equal(attempt.needsEmail, "invitee@example.com");
  assert.equal(await activityRole(db, activity, stranger), null);

  await db.query(`insert into account_verified_emails (user_id, email) values ($1, 'invitee@example.com')`, [stranger]);
  assert.ok((await acceptInvite(db, invite.id, stranger)).ok);
});

test("the owner cannot invite themselves, and only the owner can remove an invitation", async () => {
  const owner = await insertUser(db, "self@example.com");
  const other = await insertUser(db);
  const activity = await activityFor(owner, "Market");
  const self = await inviteCoOrganiser(db, {
    activityId: activity,
    ownerUserId: owner,
    inviterName: "Self",
    email: "self@example.com",
    secret,
    ctx,
  });
  assert.equal(self.ok, false);

  const invalid = await inviteCoOrganiser(db, {
    activityId: activity,
    ownerUserId: owner,
    inviterName: "Self",
    email: "not-an-email",
    secret,
    ctx,
  });
  assert.equal(invalid.ok, false);

  const notOwner = await inviteCoOrganiser(db, {
    activityId: activity,
    ownerUserId: other,
    inviterName: "Other",
    email: "x@example.com",
    secret,
    ctx,
  });
  assert.equal(notOwner.ok, false);

  const ok = await inviteCoOrganiser(db, {
    activityId: activity,
    ownerUserId: owner,
    inviterName: "Self",
    email: "pal@example.com",
    secret,
    ctx,
  });
  assert.ok(ok.ok);
  if (!ok.ok) return;
  assert.equal(await removeCoOrganiser(db, activity, other, ok.id), false);
  assert.equal(await removeCoOrganiser(db, activity, owner, ok.id), true);
  assert.deepEqual(await listCoOrganisers(db, activity), []);
});

test("a declined invitation shows as rejected, cannot be accepted, and can be sent again", async () => {
  const owner = await insertUser(db, "owner-decline@example.com");
  const friend = await insertUser(db, "decline-friend@example.com");
  const stranger = await insertUser(db, "decline-stranger@example.com");
  const activity = await activityFor(owner, "Walking group");
  const send = () =>
    inviteCoOrganiser(db, {
      activityId: activity,
      ownerUserId: owner,
      inviterName: "Owner",
      email: "decline-friend@example.com",
      secret,
      ctx,
    });
  const first = await send();
  assert.ok(first.ok);
  if (!first.ok) return;

  const wrong = await declineInvite(db, first.id, stranger);
  assert.equal(wrong.ok, false);
  assert.deepEqual((await listCoOrganisers(db, activity)).map((c) => c.status), ["pending"]);

  const declined = await declineInvite(db, first.id, friend);
  assert.ok(declined.ok);
  assert.deepEqual((await listCoOrganisers(db, activity)).map((c) => c.status), ["rejected"]);

  const late = await acceptInvite(db, first.id, friend);
  assert.equal(late.ok, false);
  assert.equal(await activityRole(db, activity, friend), null);

  const again = await send();
  assert.ok(again.ok);
  if (!again.ok) return;
  assert.equal(again.id, first.id, "the same invitation is reused");
  assert.deepEqual((await listCoOrganisers(db, activity)).map((c) => c.status), ["pending"]);
  assert.ok((await acceptInvite(db, again.id, friend)).ok);
  assert.equal(await activityRole(db, activity, friend), "co_organiser");

  const afterAccept = await declineInvite(db, first.id, friend);
  assert.equal(afterAccept.ok, false);
});
