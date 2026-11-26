import assert from "node:assert/strict";
import { test } from "node:test";
import "./helpers.ts";
import { detectIncorporation } from "../src/lib/incorporation.ts";
import { insertContact, listContacts, setIncorporation, updateContact, getContactsByIds } from "../src/lib/contacts.ts";
import { runSearch } from "../src/lib/crawler.ts";
import type { SearchProvider } from "../src/lib/search-provider.ts";

const d = (name: string, text = "", url = "https://example.org/") => detectIncorporation({ name, text, url });

test("government bodies are incorporated by web address or council name", () => {
  assert.equal(d("Libraries", "", "https://www.norfolk.gov.uk/libraries").status, "incorporated");
  assert.equal(d("Breckland District Council", "", "https://example.org/").status, "incorporated");
  assert.equal(d("Norfolk County Council").status, "incorporated");
  assert.equal(d("Norfolk and Norwich University Hospitals NHS Foundation Trust").status, "incorporated");
  assert.match(d("Libraries", "", "https://x.police.uk/").note, /Government web address/);
});

test("Ltd, Limited, plc, LLP and CIC in the name are incorporated and ask for a Companies House check", () => {
  for (const name of ["Wensum Gardeners Ltd", "Norwich Brewery Limited", "Acme plc", "Smith & Co LLP", "Wensum Gardeners CIC", "Foo Ltd. | Home", "Foo Limited - Contact us"]) {
    const r = d(name);
    assert.equal(r.status, "incorporated", name);
    assert.match(r.note, /Companies House/);
  }
});

test("a word like limited in the middle of a name is not enough", () => {
  assert.equal(d("Limited Edition Prints Gallery").status, "unknown");
});

test("a Companies House number printed on the page is a clear signal", () => {
  const r = d("Norwich Arts", "Registered in England and Wales, company number 01234567. Registered office: High Street.");
  assert.equal(r.status, "incorporated");
  assert.match(r.note, /01234567/);
  assert.equal(d("Norwich Arts", "Company registration no: SC123456").status, "incorporated");
  assert.equal(d("Norwich Arts", "Call us on 01603 123456 or visit").status, "unknown");
});

test("CIO wording, or a charity number with CIO or company wording, is incorporated", () => {
  assert.equal(d("Eaton Community Hub", "We are a Charitable Incorporated Organisation.").status, "incorporated");
  assert.equal(d("Eaton Community Hub CIO").status, "incorporated");
  assert.equal(d("Eaton Community Hub", "Registered charity number 1123456. A CIO.").status, "incorporated");
  assert.equal(d("Eaton Community Hub", "Registered charity no 1123456. A charitable company limited by guarantee.").status, "incorporated");
});

test("a charity number alone is not enough to call it incorporated", () => {
  const r = d("Eaton Community Hub", "Registered charity number 1123456.");
  assert.equal(r.status, "unknown");
  assert.match(r.note, /Charity Commission/);
});

test("trust, association, club and society names without incorporation wording are unincorporated", () => {
  for (const name of ["Eaton Village Trust", "Wensum Residents Association", "Norwich Chess Club", "Eaton Gardening Society", "Friends of Eaton Park"]) {
    assert.equal(d(name).status, "unincorporated", name);
  }
  const r = d("Eaton Village Trust", "Registered charity number 1123456.");
  assert.equal(r.status, "unincorporated");
  assert.match(r.note, /unincorporated charity/);
});

test("incorporation wording beats a trust or club name", () => {
  assert.equal(d("Eaton Village Trust Ltd").status, "incorporated");
  assert.equal(d("Eaton Chess Club", "Registered charity 1123456, a charitable incorporated organisation.").status, "incorporated");
});

test("explicit sole trader or unincorporated wording is unincorporated, and a conflict is unknown", () => {
  assert.equal(d("Jo Smith Photography", "I am a sole trader based in Norwich.").status, "unincorporated");
  assert.equal(d("Eaton Walkers", "We are an unincorporated association.").status, "unincorporated");
  assert.equal(d("Jo Smith Ltd", "I am a sole trader.").status, "unknown");
});

test("no signals is unknown and says to check Companies House", () => {
  const r = d("Norwich Pottery Studio", "Pottery classes every Tuesday.");
  assert.equal(r.status, "unknown");
  assert.match(r.note, /Companies House/);
});

test("county, borough or district alone does not make a body public", () => {
  const r = d("Norfolk County Cricket");
  assert.equal(r.status, "unknown");
  assert.match(r.note, /not treated as a public body/);
});

test("a copyright line naming a company is a signal", () => {
  assert.equal(d("Norwich Pottery Studio", "© 2026 Norwich Pottery Studio Ltd. All rights reserved.").status, "incorporated");
});

test("registered society wording is left for a manual check", () => {
  assert.equal(d("Eaton Community Society", "We are a community benefit society.").status, "unknown");
});

test("contacts default to unknown and a stored status can be edited by the owner", async () => {
  const saved = await insertContact({
    category: "organisation", name: "Plain Org", contact: "info@plain-org.example", source_url: "https://plain-org.example/", event_description: "", notes: "",
  });
  assert.ok(saved);
  const [fresh] = await getContactsByIds([saved.id]);
  assert.equal(fresh.incorporation_status, "unknown");
  assert.equal(fresh.incorporation_signals, "");
  await setIncorporation(saved.id, "incorporated");
  const [after] = await getContactsByIds([saved.id]);
  assert.equal(after.incorporation_status, "incorporated");
  assert.match(after.incorporation_signals, /Set by owner/);
  await updateContact(
    saved.id,
    { category: "organisation", name: "Plain Org", contact: "info@plain-org.example", source_url: "https://plain-org.example/", event_description: "", notes: "" },
    { status: "new", corporate_confirmed: false, incorporation_status: "unincorporated", incorporation_signals: "Owner checked." },
  );
  const [edited] = await getContactsByIds([saved.id]);
  assert.equal(edited.incorporation_status, "unincorporated");
  assert.match(edited.incorporation_signals, /Owner checked\. Set by owner\./);
  const filtered = await listContacts({ incorporation: "unincorporated" });
  assert.ok(filtered.rows.some((r) => r.id === saved.id));
  const none = await listContacts({ incorporation: "bogus" });
  assert.ok(none.total >= 1, "an unknown filter value is ignored");
});

test("search results record the detected status and signals, and social accounts are not assessed", async () => {
  const provider: SearchProvider = {
    name: "google",
    async search() {
      return [
        { title: "Norfolk County Council", url: "https://127.0.0.1/council", snippet: "Council services." },
        { title: "Eaton Walkers | Facebook", url: "https://www.facebook.com/EatonWalkers", snippet: "Walks." },
        { title: "Wensum Gardeners Ltd", url: "http://10.0.0.5/gardeners", snippet: "Gardening." },
      ];
    },
  };
  const out = await runSearch({ scope: "Norfolk incorporation test", collect: "", startIndex: 1, provider });
  assert.ok(out.ok);
  if (!out.ok) return;
  const council = out.items.find((i) => i.name === "Norfolk County Council");
  assert.equal(council?.incorporation, "incorporated");
  const ltd = out.items.find((i) => i.name === "Wensum Gardeners Ltd");
  assert.equal(ltd?.incorporation, "incorporated");
  assert.match(ltd?.incorporationNote ?? "", /Companies House/);
  const social = out.items.find((i) => i.category === "social");
  assert.equal(social?.incorporation, "unknown");
  assert.match(social?.incorporationNote ?? "", /never emailed/);
});
