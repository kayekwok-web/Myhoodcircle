import assert from "node:assert/strict";
import test from "node:test";
import { loadConfig } from "../scripts/outreach/config.ts";
import { ensureSchema, openLocalDb } from "../scripts/outreach/db.ts";
import { render, renderEmail, templates } from "../scripts/outreach/email-templates.ts";
import { parseRecipients } from "../scripts/outreach/recipients.ts";
import {
  buildMessage,
  dryRun,
  importRecipients,
  sendBatch,
  type Mailer,
  type OutgoingMessage,
} from "../scripts/outreach/send.ts";
import { unsubscribeToken, verifyUnsubscribeToken } from "../scripts/outreach/unsubscribe.ts";
import { handleResendEvent, markUnsubscribed } from "../scripts/outreach/webhook.ts";

const env = {
  OUTREACH_FROM: "My Hood Circle <hello@mail.myhoodcircle.com>",
  OUTREACH_REPLY_TO: "hello@myhoodcircle.com",
  OUTREACH_SEASON_LINE: "I noticed you've got events coming up in December.",
  OUTREACH_SENDER_NAME: "Alex Smith",
  OUTREACH_LEGAL_NAME: "My Hood Circle is operated by Man Kit Kwok",
  OUTREACH_POSTAL_ADDRESS: "1 Example Street, Norwich, NR1 1AA",
  OUTREACH_PUBLIC_BASE_URL: "https://mail.myhoodcircle.com/",
  OUTREACH_UNSUBSCRIBE_SECRET: "test-secret",
  OUTREACH_DELAY_MS: "3000",
} as unknown as NodeJS.ProcessEnv;
const config = loadConfig(env);

const csv = (rows: string[]) => `org_name,email,type\n${rows.join("\n")}\n`;

async function freshDb() {
  const db = await openLocalDb();
  await ensureSchema(db);
  return db;
}

test("render fills variables and fails on a missing or unknown one", () => {
  assert.equal(render("Hi {{org_name}}", { org_name: "Leeds" }), "Hi Leeds");
  assert.throws(() => render("Hi {{org_name}}", {}), /Missing template variable: org_name/);
  assert.throws(() => render("Hi {{org_name}}", { org_name: "  " }), /org_name/);
  assert.throws(() => render("{{event_name}}", { org_name: "x" }), /event_name/);
});

test("no template mentions event_name or event_date", () => {
  for (const t of Object.values(templates)) {
    assert.equal(/event_name|event_date/.test(t.subject + t.body), false);
  }
});

test("csv import trims and lowercases, drops duplicates and rejects bad rows", () => {
  const result = parseRecipients(
    csv([
      "Leeds Council,  Events@Leeds.GOV.UK ,gov",
      "Leeds Again,events@leeds.gov.uk,gov",
      '"Cafe, The",hi@cafe.co.uk,business',
      "No Type,x@y.com,charity",
      "Bad Email,not-an-email,gov",
      ",a@b.com,gov",
    ]),
  );
  assert.deepEqual(
    result.rows.map((r) => [r.email, r.type, r.org_name]),
    [
      ["events@leeds.gov.uk", "gov", "Leeds Council"],
      ["hi@cafe.co.uk", "business", "Cafe, The"],
    ],
  );
  assert.equal(result.duplicates, 1);
  assert.equal(result.rejected.length, 3);
  assert.throws(() => parseRecipients("org_name,email\nA,b@c.com"), /columns/);
});

test("gov_domain comes from the email domain and html escapes variables", () => {
  const { message } = buildMessage(
    { org_name: "<b>Tom & Jerry</b>", email: "events@leeds.gov.uk", type: "gov" },
    config,
  );
  assert.match(message.text, /\(@leeds\.gov\.uk\)/);
  assert.ok(message.text.includes("<b>Tom & Jerry</b>"));
  assert.ok(message.html.includes("&lt;b&gt;Tom &amp; Jerry&lt;/b&gt;"));
  assert.equal(message.html.includes("<b>Tom"), false);
  assert.ok(message.html.includes("My Hood Circle is operated by Man Kit Kwok"));
});

test("message uses the mail subdomain, reply-to and List-Unsubscribe headers", () => {
  const { message } = buildMessage(
    { id: 7, org_name: "Leeds", email: "e@leeds.gov.uk", type: "business" },
    config,
  );
  assert.equal(message.from, "My Hood Circle <hello@mail.myhoodcircle.com>");
  assert.equal(message.replyTo, "hello@myhoodcircle.com");
  assert.match(message.headers["List-Unsubscribe"], /^<mailto:hello@mail\.myhoodcircle\.com\?subject=unsubscribe>, <https:\/\/mail\.myhoodcircle\.com\/unsubscribe\/[^>]+>$/);
  assert.equal(message.headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  assert.equal(message.idempotencyKey, "outreach-recipient-7");
  assert.ok(message.text.includes("Unsubscribe: https://mail.myhoodcircle.com/unsubscribe/"));
});

test("every template renders for every type with full variables", () => {
  for (const key of ["gov", "business", "national_charity"] as const) {
    const email = renderEmail(key, {
      org_name: "Org",
      gov_domain: "org.uk",
      ...config.vars,
    });
    assert.ok(email.subject.length > 0 && email.text.length > 0 && email.html.length > 0);
  }
});

test("dry run previews 5 and needs no database", () => {
  const recipients = Array.from({ length: 9 }, (_, i) => ({
    org_name: `Org ${i}`,
    email: `e${i}@org${i}.gov.uk`,
    type: "gov" as const,
  }));
  const out = dryRun(recipients, config);
  assert.equal(out.length, 5);
  assert.ok(out[0].includes("Org 0"));
});

test("sends only pending, at most 20 per run, paced, and marks sent or failed", async () => {
  const db = await freshDb();
  const rows = Array.from({ length: 25 }, (_, i) => `Org ${i},e${i}@org${i}.gov.uk,gov`);
  await importRecipients(db, parseRecipients(csv(rows)).rows);
  await db.query("update outreach_recipients set status = 'unsubscribed' where email = 'e0@org0.gov.uk'");
  await db.query("update outreach_recipients set status = 'sent', sent_at = now() where email = 'e1@org1.gov.uk'");

  const sent: OutgoingMessage[] = [];
  const mailer: Mailer = async (message) => {
    sent.push(message);
    return { error: message.to === "e3@org3.gov.uk" ? "boom" : null };
  };
  const waits: number[] = [];
  const summary = await sendBatch(db, mailer, config, { wait: async (ms) => void waits.push(ms) });

  assert.equal(sent.length, 20);
  assert.equal(sent.some((m) => m.to === "e0@org0.gov.uk" || m.to === "e1@org1.gov.uk"), false);
  assert.deepEqual(summary, { sent: 19, failed: 1, skipped: 0 });
  assert.equal(waits.length, 19);
  assert.ok(waits.every((ms) => ms === 3000));
  const status = await db.query<{ status: string; n: string }>(
    "select status, count(*)::text as n from outreach_recipients group by status order by status",
  );
  assert.deepEqual(status.map((r) => [r.status, r.n]), [
    ["failed", "1"],
    ["pending", "3"],
    ["sent", "20"],
    ["unsubscribed", "1"],
  ]);
  const stamped = await db.query("select 1 from outreach_recipients where status = 'sent' and sent_at is null");
  assert.equal(stamped.length, 0);

  const again = await sendBatch(db, mailer, config, { wait: async () => {} });
  assert.equal(again.sent, 3);
  await db.close();
});

test("re-importing does not reset status and emails stay unique", async () => {
  const db = await freshDb();
  const rows = parseRecipients(csv(["Leeds,E@Leeds.gov.uk,gov"])).rows;
  assert.equal(await importRecipients(db, rows), 1);
  await db.query("update outreach_recipients set status = 'sent'");
  assert.equal(await importRecipients(db, rows), 0);
  assert.equal((await db.query<{ status: string }>("select status from outreach_recipients"))[0].status, "sent");
  await assert.rejects(db.query("insert into outreach_recipients (email, type, org_name) values ('X@y.com','gov','x')"));
  await db.close();
});

test("bounce and complaint webhooks set failed; unsubscribed stays unsubscribed", async () => {
  const db = await freshDb();
  await importRecipients(
    db,
    parseRecipients(csv(["A,a@a.gov.uk,gov", "B,b@b.gov.uk,gov", "C,c@c.gov.uk,business"])).rows,
  );
  await db.query("update outreach_recipients set status = 'sent' where email in ('a@a.gov.uk','b@b.gov.uk')");
  await markUnsubscribed(db, "B@b.gov.uk");
  assert.equal(await handleResendEvent(db, { type: "email.bounced", data: { to: ["A@a.gov.uk"] } }), 1);
  assert.equal(await handleResendEvent(db, { type: "email.complained", data: { to: ["c@c.gov.uk"] } }), 1);
  assert.equal(await handleResendEvent(db, { type: "email.complained", data: { to: ["b@b.gov.uk"] } }), 0);
  assert.equal(await handleResendEvent(db, { type: "email.delivered", data: { to: ["a@a.gov.uk"] } }), 0);
  const rows = await db.query<{ email: string; status: string }>(
    "select email, status from outreach_recipients order by email",
  );
  assert.deepEqual(rows.map((r) => r.status), ["failed", "unsubscribed", "failed"]);
  await db.close();
});

test("unsubscribe tokens verify and reject tampering", () => {
  const token = unsubscribeToken("A@b.com", "s");
  assert.equal(verifyUnsubscribeToken(token, "s"), "a@b.com");
  assert.equal(verifyUnsubscribeToken(token, "other"), null);
  assert.equal(verifyUnsubscribeToken(`${token}x`, "s"), null);
});

test("config fails clearly when settings are missing", () => {
  assert.throws(() => loadConfig({} as NodeJS.ProcessEnv), /OUTREACH_FROM/);
});
