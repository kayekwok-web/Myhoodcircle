import assert from "node:assert/strict";
import test from "node:test";
import {
  GOOGLE_CALLBACK_PATH,
  googleAccountFromClaims,
  googleAuthorizeUrl,
  googleRedirectUri,
  oauthStateMatches,
} from "../src/lib/google-oauth.ts";

test("callback path is the Google Console redirect path", () => {
  assert.equal(GOOGLE_CALLBACK_PATH, "/api/auth/callback/google");
});

test("redirect URI uses the env value when set", () => {
  const previous = process.env.GOOGLE_REDIRECT_URI;
  process.env.GOOGLE_REDIRECT_URI = "https://myhoodcircle.com/api/auth/callback/google";
  try {
    const uri = googleRedirectUri(new Request("http://127.0.0.1:43123/api/auth/google"));
    assert.equal(uri, "https://myhoodcircle.com/api/auth/callback/google");
  } finally {
    if (previous === undefined) delete process.env.GOOGLE_REDIRECT_URI;
    else process.env.GOOGLE_REDIRECT_URI = previous;
  }
});

test("redirect URI falls back to the request origin plus the callback path", () => {
  const previous = process.env.GOOGLE_REDIRECT_URI;
  delete process.env.GOOGLE_REDIRECT_URI;
  try {
    const uri = googleRedirectUri(new Request("http://127.0.0.1:43123/api/auth/google"));
    assert.equal(uri, "http://127.0.0.1:43123/api/auth/callback/google");
  } finally {
    if (previous === undefined) delete process.env.GOOGLE_REDIRECT_URI;
    else process.env.GOOGLE_REDIRECT_URI = previous;
  }
});

test("state must match exactly", () => {
  assert.equal(oauthStateMatches("abc", "abc"), true);
  assert.equal(oauthStateMatches("abc", "abcd"), false);
  assert.equal(oauthStateMatches(undefined, "abc"), false);
  assert.equal(oauthStateMatches("abc", null), false);
});

test("only a verified Google email is accepted", () => {
  assert.deepEqual(
    googleAccountFromClaims({ email: "Ada@Gmail.com", email_verified: true, name: "Ada" }),
    { email: "ada@gmail.com", name: "Ada" },
  );
  assert.equal(
    googleAccountFromClaims({ email: "ada@gmail.com", email_verified: false, name: "Ada" }),
    null,
  );
  assert.equal(googleAccountFromClaims({ email: "not-an-email", email_verified: "true" }), null);
});

test("authorize URL carries the callback and does not include the client secret", () => {
  const url = new URL(
    googleAuthorizeUrl({
      clientId: "client-id",
      redirectUri: "https://myhoodcircle.com/api/auth/callback/google",
      state: "state-1",
    }),
  );
  assert.equal(url.origin + url.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
  assert.equal(url.searchParams.get("redirect_uri"), "https://myhoodcircle.com/api/auth/callback/google");
  assert.equal(url.searchParams.get("client_id"), "client-id");
  assert.equal(url.searchParams.has("client_secret"), false);
});
