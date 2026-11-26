import assert from "node:assert/strict";
import { test } from "node:test";
import { isOwnerIdentity } from "../src/lib/owner.ts";

const person = { verified: true, kind: "person", emailVerified: true };

test("only the owner's verified Cursor email is allowed", () => {
  assert.equal(isOwnerIdentity({ ...person, email: "kayekwok@gmail.com" }, "production"), true);
  assert.equal(isOwnerIdentity({ ...person, email: "  KayeKwok@Gmail.com " }, "production"), true);
  assert.equal(isOwnerIdentity({ ...person, email: "someone@else.com" }, "production"), false);
  assert.equal(isOwnerIdentity({ ...person, email: "kayekwok@gmail.com.evil.com" }, "production"), false);
  assert.equal(isOwnerIdentity({ ...person, email: "kayekwok@gmail.com", emailVerified: false }, "production"), false);
  assert.equal(isOwnerIdentity({ verified: false }, "production"), false);
});

test("API keys are refused, even with the owner's email", () => {
  assert.equal(isOwnerIdentity({ verified: true, kind: "key", email: "kayekwok@gmail.com", emailVerified: true }, "production"), false);
});

test("a simulated viewer works only outside production", () => {
  const dev = { verified: true, kind: "person", simulated: true, email: "dev@example.com", emailVerified: true };
  assert.equal(isOwnerIdentity(dev, "development"), true);
  assert.equal(isOwnerIdentity(dev, "production"), false);
});
