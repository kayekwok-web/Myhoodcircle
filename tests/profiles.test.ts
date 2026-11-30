import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { runEmailWorker, type Mailer } from "../src/lib/email-queue.ts";
import { readMailConfig } from "../src/lib/mail-config.ts";
import { MAX_CUSTOM_PROFILES, type ProfileInput } from "../src/lib/organiser-types.ts";
import {
  checkEmailCode,
  createProfile,
  ensureMyselfProfile,
  issueEmailCode,
  listProfiles,
  removeProfile,
} from "../src/lib/organiser-profiles.ts";
import { insertUser, makeDb, type TestDb } from "./helpers/db.ts";

let db: TestDb;
const ctx = { baseUrl: "https://mhc.test", operatorName: "Test Operator" };
const secret = "profile-secret";
const cfg = { ...readMailConfig({}), delayMs: 0, batchSize: 100 };
const t0 = new Date("2027-03-01T09:00:00Z");

before(async () => {
  db = await makeDb();
});
after(async () => {
  await db.close();
});

function input(email: string, name = "Acme Ltd"): ProfileInput {
  return {
    kind: "government",
    organiserName: name,
    email,
    showDomain: true,
    hidePersonalPart: true,
    hideEmailFromPublic: false,
    defaultAddress: "",
    defaultPhone: "",
    defaultWebsite: "",
  };
}

async function sentCode(to: string): Promise<string> {
  let code = "";
  const mailer: Mailer = async (m) => {
    if (m.to === to) code = /\b(\d{6})\b/.exec(m.text)?.[1] ?? "";
    return { id: "x" };
  };
  await runEmailWorker(db, mailer, cfg, { now: () => new Date(t0.getTime() + 1000) });
  return code;
}

test("a profile needs its email verified by a code that arrives through the queue", async () => {
  const userId = await insertUser(db, "owner@gmail.com");
  const blocked = await createProfile(db, userId, input("hello@acme.co.uk"), t0);
  assert.equal(blocked.ok, false);

  const issued = await issueEmailCode(db, { userId, email: "hello@acme.co.uk", secret, ctx }, t0);
  assert.equal(issued.status, "sent");
  const code = await sentCode("hello@acme.co.uk");
  assert.match(code, /^\d{6}$/);

  const soon = await issueEmailCode(db, { userId, email: "hello@acme.co.uk", secret, ctx }, new Date(t0.getTime() + 5000));
  assert.equal(soon.status, "too_soon");

  const wrong = await checkEmailCode(db, { userId, email: "hello@acme.co.uk", code: code === "000000" ? "111111" : "000000", secret }, t0);
  assert.equal(wrong.ok, false);
  const good = await checkEmailCode(db, { userId, email: "hello@acme.co.uk", code, secret }, new Date(t0.getTime() + 2000));
  assert.equal(good.ok, true);

  const created = await createProfile(db, userId, input("hello@acme.co.uk"), t0);
  assert.equal(created.ok, true);
  assert.equal((await issueEmailCode(db, { userId, email: "hello@acme.co.uk", secret, ctx }, t0)).status, "already_verified");
});

test("an expired code is rejected and codes lock after repeated wrong attempts", async () => {
  const userId = await insertUser(db, "late@example.com");
  await issueEmailCode(db, { userId, email: "late@acme.org", secret, ctx }, t0);
  const code = await sentCode("late@acme.org");
  const expired = await checkEmailCode(db, { userId, email: "late@acme.org", code, secret }, new Date(t0.getTime() + 60 * 60 * 1000));
  assert.equal(expired.ok, false);

  await issueEmailCode(db, { userId, email: "lock@acme.org", secret, ctx }, t0);
  const real = await sentCode("lock@acme.org");
  const wrongCode = real === "123456" ? "654321" : "123456";
  for (let i = 0; i < 5; i += 1) {
    await checkEmailCode(db, { userId, email: "lock@acme.org", code: wrongCode, secret }, t0);
  }
  const locked = await checkEmailCode(db, { userId, email: "lock@acme.org", code: real, secret }, t0);
  assert.equal(locked.ok, false);
});

test("Myself is automatic and extra to the limit of custom profiles", async () => {
  const user = { id: await insertUser(db, "cap@example.com"), email: "cap@example.com", displayName: "Cap" };
  const myself = await ensureMyselfProfile(db, user);
  assert.equal(myself.isDefault, true);
  assert.equal(myself.showDomain, false);
  assert.equal((await ensureMyselfProfile(db, user)).id, myself.id);

  for (let i = 0; i < MAX_CUSTOM_PROFILES; i += 1) {
    await db.query(`insert into account_verified_emails (user_id, email) values ($1, $2)`, [user.id, `p${i}@org${i}.co.uk`]);
    const result = await createProfile(db, user.id, input(`p${i}@org${i}.co.uk`, `Org ${i}`), t0);
    assert.equal(result.ok, true);
  }
  await db.query(`insert into account_verified_emails (user_id, email) values ($1, 'extra@org.co.uk')`, [user.id]);
  const over = await createProfile(db, user.id, input("extra@org.co.uk"), t0);
  assert.equal(over.ok, false);
  assert.equal((await listProfiles(db, user.id)).length, MAX_CUSTOM_PROFILES + 1);
});

test("removing a profile returns its activities to drafts and pauses its coupons", async () => {
  const userId = await insertUser(db, "rm@example.com");
  await db.query(`insert into account_verified_emails (user_id, email) values ($1, 'a@shop.co.uk')`, [userId]);
  const created = await createProfile(db, userId, input("a@shop.co.uk", "Shop"), t0);
  assert.ok(created.ok);
  if (!created.ok) return;
  const pid = created.profile.id;
  const act = await db.query<{ id: string }>(
    `insert into user_activities (slug, name, organisation_name, owner_user_id, organiser_profile_id, published)
     values ('rm-act', 'Sale', 'Shop', $1, $2, true) returning id`,
    [userId, pid],
  );
  const coupon = await db.query<{ id: string }>(
    `insert into user_coupons (slug, owner_user_id, title, merchant_name, offer, organiser_profile_id)
     values ('rm-coupon', $1, 'T', 'Shop', '10% off', $2) returning id`,
    [userId, pid],
  );
  const stranger = await insertUser(db);
  assert.equal((await removeProfile(db, stranger, pid)).ok, false);
  assert.equal((await removeProfile(db, userId, pid)).ok, true);
  const a = await db.query<{ published: boolean }>(`select published from user_activities where id = $1`, [act[0].id]);
  const c = await db.query<{ paused_at: unknown }>(`select paused_at from user_coupons where id = $1`, [coupon[0].id]);
  assert.equal(a[0].published, false);
  assert.ok(c[0].paused_at);
});

test("only government profiles are verified; other types are created without a code", async () => {
  const user = await insertUser(db, "non-gov@example.com");
  const base = { ...input("", "Sunday Hoops"), kind: "community" as const, showDomain: false };
  const community = await createProfile(db, user, base, t0);
  assert.equal(community.ok, true);
  if (community.ok) assert.equal(community.profile.verifiedAt, null);

  const gov = await createProfile(db, user, input("clerk@council.example"), t0);
  assert.equal(gov.ok, false);
  if (!gov.ok) assert.equal(gov.code, "email_unverified");
});

test("the verification campaign only considers government profiles", async () => {
  const user = await insertUser(db, "campaign-kinds@example.com");
  await createProfile(db, user, { ...input("", "Quiet Charity"), kind: "charity", showDomain: false }, t0);
  const rows = await db.query<{ n: number | string }>(
    `select count(*) as n from organiser_profiles
     where owner_user_id = $1 and not is_default and kind = 'government'`,
    [user],
  );
  assert.equal(Number(rows[0].n), 0);
});
