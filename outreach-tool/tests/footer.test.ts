import assert from "node:assert/strict";
import { test } from "node:test";
import { composeEmail, hasRequiredFooter } from "../src/lib/email-format.ts";
import { DEFAULT_TEMPLATES } from "../src/lib/campaign-defaults.ts";
import { FOOTER_IDENTITY_LINE } from "../src/lib/constants.ts";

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
    assert.ok(email.text.trimEnd().endsWith(urls.unsubscribeUrl), "unsubscribe link is the very last thing in the text");
    const htmlTail = email.html.slice(email.html.indexOf("mhc-footer"));
    assert.ok(htmlTail.indexOf(FOOTER_IDENTITY_LINE) < htmlTail.indexOf("Unsubscribe</a>"), "unsubscribe link comes after the identity line");
    assert.ok(email.html.trimEnd().endsWith("</div></body></html>"));
    assert.ok(hasRequiredFooter(email));
  });
}

test("footer is small readable mid-grey text of 12px", () => {
  const email = composeEmail({ campaign: "A", category: "government", subject: "Hi", body: "Body", to: "a@b.org", name: "X", ...urls });
  assert.match(email.html, /font-size:12px;line-height:1\.5;color:#6b7280">My Hood Circle is operated by Man Kit Kwok/);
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
