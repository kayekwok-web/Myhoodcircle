import assert from "node:assert/strict";
import test from "node:test";
import { absoluteUrl, shareLink, type ShareEnv } from "../src/lib/share.ts";

const base = { origin: "https://mhc.example" };
const input = { title: "Spring Fair", path: "/activities/spring-fair" };

test("absolute URL comes from the site origin and the item's own path", () => {
  assert.equal(absoluteUrl("/coupons/free-tea", "https://mhc.example"), "https://mhc.example/coupons/free-tea");
  assert.equal(absoluteUrl("coupons/x", "https://mhc.example"), "https://mhc.example/coupons/x");
});

test("uses the native share sheet when available", async () => {
  let shared: { url: string } | undefined;
  const env: ShareEnv = { ...base, share: async (d) => void (shared = d) };
  assert.deepEqual(await shareLink(input, env), { status: "shared", url: "https://mhc.example/activities/spring-fair" });
  assert.equal(shared?.url, "https://mhc.example/activities/spring-fair");
});

test("cancelling the share sheet does not copy anything", async () => {
  let copied = false;
  const env: ShareEnv = {
    ...base,
    share: async () => {
      throw new DOMException("cancelled", "AbortError");
    },
    writeText: async () => void (copied = true),
  };
  assert.equal((await shareLink(input, env)).status, "cancelled");
  assert.equal(copied, false);
});

test("copies to the clipboard when sharing is unavailable or fails", async () => {
  let text = "";
  const env: ShareEnv = { ...base, writeText: async (t) => void (text = t) };
  assert.equal((await shareLink(input, env)).status, "copied");
  assert.equal(text, "https://mhc.example/activities/spring-fair");
  const failingShare: ShareEnv = { ...env, share: async () => { throw new Error("nope"); } };
  assert.equal((await shareLink(input, failingShare)).status, "copied");
});

test("clipboard failure falls back to select-and-copy, then to a prompt", async () => {
  const noClipboard = async () => { throw new Error("denied"); };
  assert.equal(
    (await shareLink(input, { ...base, writeText: noClipboard, legacyCopy: () => true })).status,
    "copied",
  );
  let prompted = "";
  const result = await shareLink(input, {
    ...base,
    writeText: noClipboard,
    legacyCopy: () => false,
    prompt: (_m, v) => void (prompted = v),
  });
  assert.equal(result.status, "manual");
  assert.equal(prompted, "https://mhc.example/activities/spring-fair");
});
