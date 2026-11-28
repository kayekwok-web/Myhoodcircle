import assert from "node:assert/strict";
import { test } from "node:test";
import { CLOSING_LINE, SIGNATURE_REPLY_LINE, composeEmail, hasRequiredFooter } from "../src/lib/email-format.ts";
import { DEFAULT_TEMPLATES } from "../src/lib/campaign-defaults.ts";
import {
  FOOTER_IDENTITY_LINE,
  FOOTER_WEBSITE_URL,
  SENDER_NAME,
  SIGNATURE_CONTACT_EMAIL,
  SIGNATURE_LOGO_URL,
} from "../src/lib/constants.ts";

const urls = {
  unsubscribeUrl: "https://tool.example/unsubscribe/abc.def",
  oneClickUrl: "https://tool.example/api/unsubscribe/abc.def",
};

for (const campaign of ["A", "B"] as const) {
  test(`campaign ${campaign}: footer and unsubscribe link are appended to HTML and text`, () => {
    const email = composeEmail({
      campaign,
      category: campaign === "A" ? "government" : "organisation",
      subject: DEFAULT_TEMPLATES[campaign].subject,
      body: DEFAULT_TEMPLATES[campaign].body,
      to: "info@example.org",
      name: "Example Council",
      ...urls,
    });
    assert.ok(email.html.includes(FOOTER_IDENTITY_LINE));
    assert.ok(email.text.includes(FOOTER_IDENTITY_LINE));
    assert.ok(email.html.includes(`href="${urls.unsubscribeUrl}"`));
    assert.ok(email.text.trimEnd().endsWith(FOOTER_IDENTITY_LINE), "the operator line is the very last thing in the text");
    const htmlTail = email.html.slice(email.html.indexOf("mhc-footer"));
    const footerOrder = ["Unsubscribe</a>", FOOTER_WEBSITE_URL, FOOTER_IDENTITY_LINE];
    let at = -1;
    for (const part of footerOrder) {
      const idx = htmlTail.indexOf(part, at + 1);
      assert.ok(idx > at, `expected "${part}" in footer order`);
      at = idx;
    }
    assert.equal(htmlTail.includes(SIGNATURE_CONTACT_EMAIL), false);
    assert.ok(!/phone|tel:|\+44|postal|address/i.test(htmlTail));
    assert.ok(email.html.trimEnd().endsWith("</div></body></html>"));
    assert.ok(hasRequiredFooter(email));
  });
}

test("default signature renders above the closing line and replaces a hand-typed sign-off", () => {
  const email = composeEmail({ campaign: "B", category: "organisation", subject: "Hi", body: "Body", to: "a@b.org", name: "X", ...urls });
  const textOrder = [
    SIGNATURE_REPLY_LINE,
    "Best regards,",
    SENDER_NAME,
    FOOTER_WEBSITE_URL,
    SIGNATURE_CONTACT_EMAIL,
    CLOSING_LINE,
    `Unsubscribe: ${urls.unsubscribeUrl}`,
    FOOTER_WEBSITE_URL,
    FOOTER_IDENTITY_LINE,
  ];
  let last = -1;
  for (const part of textOrder) {
    const idx = email.text.indexOf(part, last + 1);
    assert.ok(idx > last, `expected "${part}" in order in plain text`);
    last = idx;
  }
  const htmlOrder = [
    SIGNATURE_REPLY_LINE,
    `Best regards,<br>${SENDER_NAME}`,
    `src="${SIGNATURE_LOGO_URL}"`,
    FOOTER_WEBSITE_URL,
    `mailto:${SIGNATURE_CONTACT_EMAIL}`,
    "If you&#39;re not interested, just ignore this email — we won&#39;t contact you again.",
    "mhc-footer",
    urls.unsubscribeUrl,
    FOOTER_WEBSITE_URL,
    FOOTER_IDENTITY_LINE,
  ];
  last = -1;
  for (const part of htmlOrder) {
    const idx = email.html.indexOf(part, last + 1);
    assert.ok(idx > last, `expected "${part}" in order in HTML`);
    last = idx;
  }
  assert.ok(email.text.trimEnd().endsWith(FOOTER_IDENTITY_LINE));

  const custom = composeEmail({
    campaign: "B",
    category: "organisation",
    subject: "Hi",
    body: "Body\n\nBest regards,\nCustom Sender",
    to: "a@b.org",
    name: "X",
    ...urls,
  });
  assert.equal(custom.text.match(/best regards/gi)?.length, 1);
  assert.equal(custom.text.includes("Custom Sender"), false);
  assert.ok(custom.text.includes(SENDER_NAME));
  assert.ok(custom.html.includes("mhc-signature"));
  assert.ok(custom.html.includes(`src="${SIGNATURE_LOGO_URL}"`));
  assert.ok(custom.text.indexOf("Body") < custom.text.indexOf(SIGNATURE_REPLY_LINE));
  assert.ok(custom.text.indexOf(SENDER_NAME) < custom.text.indexOf(CLOSING_LINE));

  const retyped = composeEmail({
    campaign: "B",
    category: "organisation",
    subject: "Hi",
    body: `Body\n\n${SIGNATURE_REPLY_LINE}\n\nBest regards,\nAlex Smith\n\n${CLOSING_LINE}`,
    to: "a@b.org",
    name: "X",
    ...urls,
  });
  assert.equal(retyped.text.split(SIGNATURE_REPLY_LINE).length - 1, 1);
  assert.equal(retyped.text.split(CLOSING_LINE).length - 1, 1);
  assert.equal(retyped.html.split("mhc-signature").length - 1, 1);
});

test("a plain closing line sits after the body and before the footer", () => {
  const email = composeEmail({ campaign: "A", category: "government", subject: "Hi", body: "Body", to: "a@b.org", name: "X", ...urls });
  const htmlLine = "If you&#39;re not interested, just ignore this email — we won&#39;t contact you again.";
  assert.ok(email.text.includes(CLOSING_LINE));
  assert.ok(email.html.includes(htmlLine));
  assert.ok(email.text.indexOf(CLOSING_LINE) < email.text.indexOf("Unsubscribe:"));
  assert.ok(email.html.indexOf(htmlLine) < email.html.indexOf("mhc-footer"));
  assert.match(email.html, new RegExp(`<p style="margin:0 0 16px;line-height:1\\.55">${htmlLine}</p>`));
  const again = composeEmail({ campaign: "A", category: "government", subject: "Hi", body: `Body\n\n${CLOSING_LINE}`, to: "a@b.org", name: "X", ...urls });
  assert.equal(again.text.split(CLOSING_LINE).length - 1, 1);
});

test("footer name, website and unsubscribe are 11px grey on a single row, with no phone number", () => {
  const email = composeEmail({ campaign: "A", category: "government", subject: "Hi", body: "Body", to: "a@b.org", name: "X", ...urls });
  const tail = email.html.slice(email.html.indexOf("mhc-footer"));
  assert.match(tail, /<table role="presentation" width="100%"[^>]*><tr>/);
  assert.match(tail, /<td align="left"[^>]*><a href="[^"]*" style="color:#6b7280;font-size:11px;line-height:1\.5;text-decoration:underline">Unsubscribe<\/a><\/td>/);
  assert.match(tail, /<td align="center"[^>]*><a href="https:\/\/myhoodcircle\.com" style="color:#6b7280;font-size:11px;line-height:1\.5;text-decoration:underline">https:\/\/myhoodcircle\.com<\/a><\/td>/);
  assert.match(tail, /<td align="right" style="padding:0;font-size:11px;line-height:1\.5;color:#6b7280;vertical-align:top;text-align:right;padding-left:8px">My Hood Circle is operated by Man Kit Kwok<\/td>/);
  assert.ok(email.text.includes(FOOTER_WEBSITE_URL));
  assert.ok(!/phone|tel:|\+44/i.test(tail));
});

test("headers carry List-Unsubscribe and one-click POST", () => {
  const email = composeEmail({ campaign: "B", category: "organisation", subject: "Hi", body: "Body", to: "a@b.org", name: "X", ...urls });
  assert.equal(email.headers["List-Unsubscribe"], `<${urls.oneClickUrl}>`);
  assert.equal(email.headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
});

test("the footer is added even when the body already mentions unsubscribing, and cannot be skipped", () => {
  const email = composeEmail({ campaign: "B", category: "organisation", subject: "Hi", body: "Reply STOP to opt out", to: "a@b.org", name: "X", ...urls });
  assert.ok(email.text.includes("Unsubscribe: https://tool.example/unsubscribe/abc.def"));
  assert.throws(() => composeEmail({ campaign: "B", category: "organisation", subject: "Hi", body: "Body", to: "a@b.org", name: "X", unsubscribeUrl: "mailto:stop@x.org", oneClickUrl: urls.oneClickUrl }), /unsubscribe link/);
});

test("a message with the footer stripped fails the footer check", () => {
  const email = composeEmail({ campaign: "A", category: "government", subject: "Hi", body: "Body", to: "a@b.org", name: "X", ...urls });
  assert.equal(hasRequiredFooter({ ...email, html: email.html.replace(FOOTER_IDENTITY_LINE, "") }), false);
  assert.equal(hasRequiredFooter({ ...email, text: email.text.replace(/\n\n--[\s\S]*$/, "") }), false);
});

test("organisation names are escaped in HTML and cannot inject header lines", () => {
  const email = composeEmail({
    campaign: "A",
    category: "government",
    subject: "Events for {{name}}",
    body: "Hello {{name}}",
    to: "a@b.org",
    name: "<script>alert(1)</script>\r\nBcc: x@y.z",
    ...urls,
  });
  assert.ok(!email.html.includes("<script>"));
  assert.ok(!/[\r\n]/.test(email.subject));
});
