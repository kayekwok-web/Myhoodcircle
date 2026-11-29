import assert from "node:assert/strict";
import { test } from "node:test";
import { composeEmail } from "../src/lib/email-format.ts";
import {
  HOW_IT_WORKS_ADD_ORGANISATION,
  HOW_IT_WORKS_GOVERNMENT,
  HOW_IT_WORKS_REGISTER,
  howItWorksText,
  withHoodCircleName,
} from "../src/lib/templates.ts";

const urls = {
  unsubscribeUrl: "https://tool.example/unsubscribe/abc.def",
  oneClickUrl: "https://tool.example/api/unsubscribe/abc.def",
};

test("how it works keeps the add-organisation point hideable and the government line last", () => {
  assert.equal(HOW_IT_WORKS_REGISTER, "Register with a personal email address. Anyone is welcome to post events as well.");
  const shown = howItWorksText(true);
  assert.match(shown, new RegExp(`1\\. ${HOW_IT_WORKS_REGISTER}`));
  assert.match(shown, new RegExp(`2\\. ${HOW_IT_WORKS_ADD_ORGANISATION.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
  assert.match(shown, new RegExp(`3\\. ${HOW_IT_WORKS_GOVERNMENT.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));

  const hidden = howItWorksText(false);
  assert.equal(hidden.includes(HOW_IT_WORKS_ADD_ORGANISATION), false);
  assert.match(hidden, new RegExp(`1\\. ${HOW_IT_WORKS_REGISTER}`));
  assert.match(hidden, new RegExp(`2\\. ${HOW_IT_WORKS_GOVERNMENT.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`));
});

test("the hideable-email wording is gone from the list and from older saved bodies", () => {
  assert.equal(
    HOW_IT_WORKS_ADD_ORGANISATION,
    "Then add your organisation using your work email address at your government domain. Your domain (@{{gov_domain}}) shows after your organisation name, meaning your email is verified.",
  );
  const email = composeEmail({
    campaign: "A",
    category: "government",
    subject: "Hi",
    body: "2. Then add your organisation using your work email address, at your {{gov_domain}}. Your domain is shown as your organization, and the personal part of your email can be hidden.",
    to: "events@leeds.gov.uk",
    name: "Leeds",
    ...urls,
  });
  assert.ok(email.text.includes("2. Then add your organisation using your work email address at your government domain. Your domain (@leeds.gov.uk) shows after your organisation name, meaning your email is verified.\n"));
  assert.equal(/can be hidden/i.test(email.text + email.html), false);
});

test("an older saved body is sent with the agreed point 1 and the right inbox domain", () => {
  const email = composeEmail({
    campaign: "A",
    category: "government",
    subject: "Hi",
    body: [
      "How it works:",
      "1. Register with a person email address about two minute. Individual people can also post events.",
      "Questions? hello@myhomecircle.com",
    ].join("\n"),
    to: "events@leeds.gov.uk",
    name: "Leeds",
    ...urls,
  });
  assert.ok(email.text.includes("1. Register with a personal email address. Anyone is welcome to post events as well.\n"));
  assert.equal(/Individual people|two minute|myhomecircle/i.test(email.text + email.html), false);
  assert.ok(email.text.includes("hello@myhoodcircle.com"));
});

test("every form of home circle becomes hood circle in the subject and body", () => {
  assert.equal(
    withHoodCircleName("Hello at my home circle, My Home Circle, Home Circle, hello@myhomecircle.com, homesircle.com"),
    "Hello at My Hood Circle, My Hood Circle, Hood Circle, hello@myhoodcircle.com, hoodcircle.com",
  );
  const email = composeEmail({
    campaign: "A",
    category: "government",
    subject: "List your events on My Home Circle",
    body: "Write to hello@myhomecircle.com about my home circle.",
    to: "events@leeds.gov.uk",
    name: "Leeds",
    ...urls,
  });
  assert.equal(email.subject, "List your events on My Hood Circle");
  assert.equal(/home\s*s?circle|homesircle/i.test(email.subject + email.text + email.html), false);
});

test("a government email always includes the features line once, and a private email does not", () => {
  const government = composeEmail({
    campaign: "A",
    category: "government",
    subject: "Hi",
    body: "Body",
    to: "events@leeds.gov.uk",
    name: "Leeds",
    ...urls,
  });
  assert.equal(government.text.split(HOW_IT_WORKS_GOVERNMENT).length - 1, 1);
  assert.ok(government.text.indexOf(HOW_IT_WORKS_GOVERNMENT) < government.text.indexOf("If you're not interested"));

  const again = composeEmail({
    campaign: "A",
    category: "government",
    subject: "Hi",
    body: `Body\n\n${HOW_IT_WORKS_GOVERNMENT}`,
    to: "events@leeds.gov.uk",
    name: "Leeds",
    ...urls,
  });
  assert.equal(again.text.split(HOW_IT_WORKS_GOVERNMENT).length - 1, 1);

  const organisation = composeEmail({
    campaign: "B",
    category: "organisation",
    subject: "Hi",
    body: "Body",
    to: "info@oaktrust.org",
    name: "Oak",
    ...urls,
  });
  assert.equal(organisation.text.includes(HOW_IT_WORKS_GOVERNMENT), false);
});
