import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { SAFE_LINK_REL, safeHttpUrl } from "../src/lib/links.ts";
import { localBuzzPosts, RETIRED_LOCAL_BUZZ_IDS } from "../src/lib/local-buzz-data.ts";

test("every Local Buzz post has readable text of our own and a safe source link", () => {
  assert.ok(localBuzzPosts.length === 5);
  const ids = new Set<string>();
  for (const p of localBuzzPosts) {
    assert.ok(!ids.has(p.id), `duplicate id ${p.id}`);
    ids.add(p.id);
    assert.ok(p.title.trim(), p.id);
    assert.ok(p.blurb.trim().length > 40, `${p.id}: summary missing`);
    assert.ok(p.placeLabel.trim() && p.sourceLabel.trim(), p.id);
    assert.ok(safeHttpUrl(p.sourceUrl), `${p.id}: source link rejected`);
    assert.match(p.sourceUrl, /^https?:\/\//);
  }
});

test("story page shows our summary, opens the source safely, never embeds it", () => {
  const page = readFileSync("src/app/local-buzz/[id]/page.tsx", "utf8");
  assert.match(page, /post\.blurb/);
  assert.match(page, /target="_blank"/);
  assert.match(page, /SAFE_LINK_REL/);
  assert.equal(SAFE_LINK_REL, "noopener noreferrer");
  assert.match(page, /without registering/);
  for (const f of [
    "src/app/local-buzz/[id]/page.tsx",
    "src/app/local-buzz/page.tsx",
    "src/components/buzz/LocalBuzzCard.tsx",
  ]) {
    assert.doesNotMatch(readFileSync(f, "utf8"), /<iframe|getSessionUser|requireSignedIn|headers\(\)/, f);
  }
  assert.ok(readdirSync("src/components/buzz").includes("LocalBuzzCard.tsx"));
});

test("retired stories are gone and the five BBC News stories remain", () => {
  assert.equal(localBuzzPosts.length, 5);
  assert.ok(localBuzzPosts.every((p) => p.sourceLabel === "BBC News"));
  const ids = localBuzzPosts.map((p) => p.id);
  for (const id of RETIRED_LOCAL_BUZZ_IDS) assert.ok(!ids.includes(id), id);
  const urls = localBuzzPosts.map((p) => p.sourceUrl).join(" ");
  assert.doesNotMatch(urls, /suffolknews|leicestermercury/);
  const page = readFileSync("src/app/local-buzz/[id]/page.tsx", "utf8");
  assert.match(page, /RETIRED_LOCAL_BUZZ_IDS\.includes\(id\)\) redirect\("\/local-buzz"\)/);
});
