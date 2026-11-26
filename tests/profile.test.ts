import assert from "node:assert/strict";
import test from "node:test";
import {
  AVATAR_MAX_BYTES,
  checkAvatarUpload,
  imageSize,
  sniffImageType,
} from "../src/lib/avatar.ts";
import {
  MAX_BIO,
  MAX_DISPLAY_NAME,
  SUPPORTED_LANGUAGES,
  initialsFor,
  parseProfileBody,
} from "../src/lib/profile-input.ts";

const png = (w: number, h: number) => {
  const b = new Uint8Array(33);
  b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  new DataView(b.buffer).setUint32(16, w);
  new DataView(b.buffer).setUint32(20, h);
  return b;
};
const jpeg = (w: number, h: number) =>
  Uint8Array.from([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, h >> 8, h & 255, w >> 8, w & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
const webpVp8x = (w: number, h: number) => {
  const b = new Uint8Array(40);
  b.set([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38, 0x58]);
  const wm = w - 1, hm = h - 1;
  b.set([wm & 255, (wm >> 8) & 255, (wm >> 16) & 255, hm & 255, (hm >> 8) & 255, (hm >> 16) & 255], 24);
  return b;
};

test("sniffs PNG, JPEG and WebP by content", () => {
  assert.equal(sniffImageType(png(10, 10)), "image/png");
  assert.equal(sniffImageType(jpeg(10, 10)), "image/jpeg");
  assert.equal(sniffImageType(webpVp8x(10, 10)), "image/webp");
  assert.equal(sniffImageType(new TextEncoder().encode("<svg xmlns='x'></svg>")), null);
  assert.equal(sniffImageType(new TextEncoder().encode("GIF89a....")), null);
});

test("reads dimensions from headers", () => {
  assert.deepEqual(imageSize(png(640, 480), "image/png"), { width: 640, height: 480 });
  assert.deepEqual(imageSize(jpeg(800, 600), "image/jpeg"), { width: 800, height: 600 });
  assert.deepEqual(imageSize(webpVp8x(300, 200), "image/webp"), { width: 300, height: 200 });
});

test("accepts a valid avatar", () => {
  assert.deepEqual(checkAvatarUpload("image/png", png(256, 256)), { ok: true, type: "image/png" });
});

test("rejects SVG whatever it claims to be", () => {
  const svg = new TextEncoder().encode("<svg xmlns='http://www.w3.org/2000/svg'><script>1</script></svg>");
  assert.equal(checkAvatarUpload("image/svg+xml", svg).ok, false);
  assert.equal(checkAvatarUpload("image/png", svg).ok, false);
  assert.equal(checkAvatarUpload("image/jpeg", svg).ok, false);
});

test("rejects a mismatch between declared type and magic bytes", () => {
  assert.equal(checkAvatarUpload("image/jpeg", png(10, 10)).ok, false);
  assert.equal(checkAvatarUpload("image/webp", png(10, 10)).ok, false);
});

test("rejects oversized files and huge dimensions", () => {
  const big = new Uint8Array(AVATAR_MAX_BYTES + 1);
  big.set(png(10, 10));
  assert.equal(checkAvatarUpload("image/png", big).ok, false);
  assert.equal(checkAvatarUpload("image/png", png(5000, 100)).ok, false);
  assert.equal(checkAvatarUpload("image/png", new Uint8Array(0)).ok, false);
});

test("profile body: valid input is cleaned", () => {
  const r = parseProfileBody({ displayName: "  Sam \u202e  Lee ", bio: "Hi\r\n\r\n\r\n\r\nthere\u200b", language: "en" });
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.value.displayName, "Sam Lee");
    assert.equal(r.value.bio, "Hi\n\nthere");
  }
});

test("profile body: caps, language and types", () => {
  assert.equal(parseProfileBody({ displayName: "x".repeat(MAX_DISPLAY_NAME + 1), bio: "" }).ok, false);
  assert.equal(parseProfileBody({ displayName: "x".repeat(MAX_DISPLAY_NAME), bio: "" }).ok, true);
  assert.equal(parseProfileBody({ displayName: "A", bio: "b".repeat(MAX_BIO + 1) }).ok, false);
  assert.equal(parseProfileBody({ displayName: "A", bio: "b".repeat(MAX_BIO) }).ok, true);
  assert.equal(parseProfileBody({ displayName: "A", bio: "", language: "fr" }).ok, false);
  assert.equal(parseProfileBody({ displayName: "   ", bio: "" }).ok, false);
  assert.equal(parseProfileBody({ displayName: 5, bio: "" }).ok, false);
  assert.equal(parseProfileBody(null).ok, false);
  assert.deepEqual(SUPPORTED_LANGUAGES.map((l) => l.code), ["en"]);
});

test("markup stays as plain text (never interpreted)", () => {
  const r = parseProfileBody({ displayName: "<b>Sam</b>", bio: "<script>alert(1)</script>" });
  assert.equal(r.ok, true);
  if (r.ok) assert.equal(r.value.bio, "<script>alert(1)</script>");
});

test("initials", () => {
  assert.equal(initialsFor("Sam Lee"), "SL");
  assert.equal(initialsFor("dev"), "D");
  assert.equal(initialsFor("  "), "?");
});
