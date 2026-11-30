import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";

function walk(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : [full];
  });
}

const files = walk("src").filter((f) => /\.(ts|tsx)$/.test(f));

test("no raw HTML injection of user text", () => {
  const hits = files.filter((f) => readFileSync(f, "utf8").includes("dangerouslySetInnerHTML"));
  assert.deepEqual(hits, []);
});

test("only the location library writes to the shared saved_places table", () => {
  const writes = /(insert\s+into|update|delete\s+from)\s+saved_places/i;
  const hits = files.filter((f) => !f.endsWith("location-db.ts") && writes.test(readFileSync(f, "utf8")));
  assert.deepEqual(hits, []);
});

test("user links are never rendered with a bare target=_blank", () => {
  for (const f of files.filter((x) => x.endsWith(".tsx"))) {
    const text = readFileSync(f, "utf8");
    for (const m of text.matchAll(/<a\b[^>]*target="_blank"[^>]*>/g)) {
      assert.match(m[0], /rel=\{?["']?(SAFE_LINK_REL|noopener)/, `${f}: ${m[0]}`);
    }
  }
});
