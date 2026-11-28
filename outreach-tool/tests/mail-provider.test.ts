import assert from "node:assert/strict";
import { test } from "node:test";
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
