import assert from "node:assert/strict";
import { test } from "node:test";
import { safeHref, safeHttpUrl } from "../src/lib/links.ts";

test("accepts plain http and https links", () => {
  assert.equal(safeHttpUrl("https://example.com/a?b=1"), "https://example.com/a?b=1");
  assert.equal(safeHttpUrl("  http://example.org  "), "http://example.org/");
  assert.equal(safeHref("https://example.com"), "https://example.com/");
});

test("rejects script, data and other schemes", () => {
  for (const bad of [
    "javascript:alert(1)",
    "JaVaScRiPt:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "file:///etc/passwd",
    "ftp://example.com",
    "//example.com",
    "example.com",
    "mailto:a@b.co",
  ]) {
    assert.equal(safeHttpUrl(bad), null, bad);
    assert.equal(safeHref(bad), undefined, bad);
  }
});

test("strips whitespace, control and zero-width tricks before checking", () => {
  assert.equal(safeHttpUrl("java\tscript:alert(1)"), null);
  assert.equal(safeHttpUrl("java\nscript:alert(1)"), null);
  assert.equal(safeHttpUrl("\u0000javascript:alert(1)"), null);
  assert.equal(safeHttpUrl("java\u200bscript:alert(1)"), null);
  assert.equal(safeHttpUrl("ht\ttps://example.com"), "https://example.com/");
  assert.equal(safeHttpUrl("https://exa\u200bmple.com"), "https://example.com/");
});

test("rejects empty, hostless and over-long links", () => {
  assert.equal(safeHttpUrl(""), null);
  assert.equal(safeHttpUrl(null), null);
  assert.equal(safeHttpUrl(undefined), null);
  assert.equal(safeHttpUrl("https://"), null);
  assert.equal(safeHttpUrl(`https://example.com/${"a".repeat(2100)}`), null);
});
