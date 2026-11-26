import assert from "node:assert/strict";
import { test } from "node:test";
import {
  configuredTesterSecret,
  constantTimeEqual,
  simulatedViewerAllowed,
  testerAccessGranted,
  testerEmails,
  testerTokenMatches,
} from "../src/lib/tester-secret.ts";

const SECRET = "a-long-random-tester-secret-123";
const prod = { NODE_ENV: "production", MHC_TESTER_SECRET: SECRET };

test("secret unset or too short means off", () => {
  assert.equal(configuredTesterSecret({}), null);
  assert.equal(configuredTesterSecret({ MHC_TESTER_SECRET: "short" }), null);
  assert.equal(testerTokenMatches("short", { MHC_TESTER_SECRET: "short" }), false);
  assert.equal(testerTokenMatches("", prod), false);
  assert.equal(testerTokenMatches(null, prod), false);
});

test("token must match the configured secret exactly", () => {
  assert.equal(testerTokenMatches(SECRET, prod), true);
  assert.equal(testerTokenMatches(`${SECRET}x`, prod), false);
  assert.equal(testerTokenMatches("guess", prod), false);
});

test("constantTimeEqual compares values of different length safely", () => {
  assert.equal(constantTimeEqual("abc", "abc"), true);
  assert.equal(constantTimeEqual("abc", "abcd"), false);
  assert.equal(constantTimeEqual("", ""), true);
});

test("simulated viewer: denied in production without the secret", () => {
  assert.equal(simulatedViewerAllowed(null, { NODE_ENV: "production" }), false);
  assert.equal(simulatedViewerAllowed("anything", { NODE_ENV: "production" }), false);
  assert.equal(simulatedViewerAllowed(null, prod), false);
  assert.equal(simulatedViewerAllowed("wrong", prod), false);
  assert.equal(simulatedViewerAllowed(SECRET, prod), true);
});

test("simulated viewer: never on a hosted app, even with the secret", () => {
  assert.equal(simulatedViewerAllowed(SECRET, { ...prod, CURSOR_APP_ID: "app" }), false);
  assert.equal(simulatedViewerAllowed(SECRET, { ...prod, VERCEL: "1" }), false);
  assert.equal(simulatedViewerAllowed(null, { NODE_ENV: "development", VERCEL: "1" }), false);
});

test("simulated viewer: plain dev keeps working", () => {
  assert.equal(simulatedViewerAllowed(null, { NODE_ENV: "development" }), true);
});

test("tester access needs secret, token and an allowlisted email", () => {
  const env = { ...prod, MHC_TESTER_EMAILS: "Tester@Example.com, other@example.com" };
  assert.deepEqual([...testerEmails(env)], ["tester@example.com", "other@example.com"]);
  assert.equal(testerAccessGranted({ token: SECRET, email: "tester@example.com", env }), true);
  assert.equal(testerAccessGranted({ token: SECRET, email: "nobody@example.com", env }), false);
  assert.equal(testerAccessGranted({ token: "bad", email: "tester@example.com", env }), false);
  assert.equal(testerAccessGranted({ token: null, email: "tester@example.com", env }), false);
  assert.equal(testerAccessGranted({ token: SECRET, email: null, env }), false);
  assert.equal(
    testerAccessGranted({ token: SECRET, email: "tester@example.com", env: { ...env, MHC_TESTER_SECRET: "" } }),
    false,
  );
  assert.equal(
    testerAccessGranted({ token: SECRET, email: "tester@example.com", env: { ...prod } }),
    false,
  );
});
