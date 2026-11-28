import assert from "node:assert/strict";
import { test } from "node:test";
import { TEST_INBOX } from "../src/lib/constants.ts";
import { sql } from "../src/lib/db.ts";
import { sendTestEmail } from "../src/lib/sending.ts";

const origin = "http://127.0.0.1:43200";

test("dry-run records a test to the fixed inbox and does not email it", async () => {
  delete process.env.OUTREACH_EMAIL_API_KEY;
  delete process.env.OUTREACH_FROM_ADDRESS;
  delete process.env.OUTREACH_PUBLIC_BASE_URL;
  const out = await sendTestEmail({
    campaign: "A",
    subject: "December events",
    body: "Hello there",
    to: TEST_INBOX,
    requestOrigin: origin,
  });
  assert.equal(out.mode, "dry-run");
  assert.equal(out.result, "dry-run");
  const rows = await sql<{ recipient: string; preview: string }>(
    "select recipient, preview from send_log where kind = 'test' and recipient = $1 order by id desc limit 1",
    [TEST_INBOX],
  );
  assert.equal(rows[0].recipient, TEST_INBOX);
  assert.match(rows[0].preview, /Subject: \[Test\] December events/);
});

test("live mode sends a test to the inbox and refuses any other address", async () => {
  process.env.OUTREACH_EMAIL_API_KEY = "test-key";
  process.env.OUTREACH_FROM_ADDRESS = "My Hood Circle <hello@example.org>";
  process.env.OUTREACH_PUBLIC_BASE_URL = "https://tool.example";
  const calls: { url: string; to: string[]; subject: string }[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const body = JSON.parse(String((init as RequestInit).body)) as { to: string[]; subject: string };
    calls.push({ url: String(url), to: body.to, subject: body.subject });
    return new Response(JSON.stringify({ id: "re_test_1" }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const out = await sendTestEmail({
      campaign: "A",
      subject: "December events",
      body: "Hello there",
      to: TEST_INBOX,
      requestOrigin: origin,
    });
    assert.equal(out.result, "sent");
    assert.equal(out.detail, "Provider id re_test_1");
    assert.deepEqual(calls, [{ url: "https://api.resend.com/emails", to: [TEST_INBOX], subject: "[Test] December events" }]);
    await assert.rejects(
      () => sendTestEmail({ campaign: "A", subject: "Hi", body: "Hello there", to: "other@example.com", requestOrigin: origin }),
      /test inbox/,
    );
    assert.equal(calls.length, 1);
  } finally {
    globalThis.fetch = original;
    delete process.env.OUTREACH_EMAIL_API_KEY;
    delete process.env.OUTREACH_FROM_ADDRESS;
    delete process.env.OUTREACH_PUBLIC_BASE_URL;
  }
});
