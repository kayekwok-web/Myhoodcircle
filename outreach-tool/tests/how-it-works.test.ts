import assert from "node:assert/strict";
import { test } from "node:test";
import { composeEmail } from "../src/lib/email-format.ts";
import {
  HOW_IT_WORKS_ADD_ORGANISATION,
  HOW_IT_WORKS_GOVERNMENT,
  HOW_IT_WORKS_REGISTER,
  howItWorksText,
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
