import assert from "node:assert/strict";
import { test } from "node:test";
import { SIGNATURE_LOGO_URL } from "../src/lib/constants.ts";
import { resendProvider } from "../src/lib/mail-provider.ts";
import type { PreparedEmail } from "../src/lib/email-format.ts";

test("a provider rejection carries the provider's reason, not just the status code", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    new Response(JSON.stringify({ statusCode: 403, name: "validation_error", message: "The marshallcode.com domain is not verified." }), {
      status: 403,
      headers: { "content-type": "application/json" },
    }),
  );
  const email = { to: "hello@myhoodcircle.com", subject: "Hi", html: "<p>Hi</p>", text: "Hi", headers: {} } as unknown as PreparedEmail;
  await assert.rejects(
    resendProvider("key").send(email, "hello@marshallcode.com"),
    /HTTP 403: The marshallcode\.com domain is not verified\./,
  );
});

test("the signature logo is sent inline so it shows without the public URL", async (t) => {
  let sent: { html: string; attachments?: { content_id: string; content: string }[] } | null = null;
  t.mock.method(globalThis, "fetch", async (_url: string, init: { body: string }) => {
    sent = JSON.parse(init.body);
    return new Response(JSON.stringify({ id: "abc" }), { status: 200 });
  });
  const email = {
    to: "kayekwok@gmail.com",
    subject: "Hi",
    html: `<img src="${SIGNATURE_LOGO_URL}" alt="My Hood Circle" />`,
    text: "Hi",
    headers: {},
  } as unknown as PreparedEmail;
  await resendProvider("key").send(email, "hello@myhoodcircle.com");
  assert.ok(sent);
  const msg = sent as { html: string; attachments?: { content_id: string; content: string }[] };
  assert.match(msg.html, /src="cid:mhc-logo"/);
  assert.equal(msg.html.includes(SIGNATURE_LOGO_URL), false);
  assert.equal(msg.attachments?.[0].content_id, "mhc-logo");
  const png = Buffer.from(msg.attachments![0].content, "base64");
  assert.equal(png.subarray(1, 4).toString(), "PNG");
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [192, 92]);
});
