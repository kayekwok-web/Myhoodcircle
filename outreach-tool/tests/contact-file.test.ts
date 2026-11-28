import assert from "node:assert/strict";
import { test } from "node:test";
import { strToU8, zipSync } from "fflate";
import {
  chooseCampaign,
  describeSkipped,
  FileError,
  MAX_UPLOAD_ROWS,
  parseContactTable,
  parseCsv,
  readCategory,
  readXlsx,
} from "../src/lib/contact-file.ts";

const csv = [
  "Name,Email,Category,Website,Event,Notes",
  'Camden Council,events@camden.gov.uk,Government department,https://camden.gov.uk,"Summer fair, 4 July",',
  'Oak Trust,hello@oaktrust.org,Private organisation or charity,,,"Says ""hi"""',
  "Cllr Sam,sam@x.org,Social media individual,,,",
  "Blank Cat,blank@x.org,,,,",
  "Odd Cat,odd@x.org,Widgets,,,",
  "No Mail,,government,,,",
  ",nobody@x.org,government,,,",
  "Camden Again,EVENTS@camden.gov.uk,gov,,,",
].join("\r\n");

test("CSV parsing handles quotes, commas inside quotes, CRLF, BOM and other delimiters", () => {
  const rows = parseCsv("\uFEFFa,b\r\n\"x, y\",\"he said \"\"hi\"\"\"\r\n");
  assert.deepEqual(rows, [["a", "b"], ["x, y", 'he said "hi"']]);
  assert.deepEqual(parseCsv("a;b\n1;2"), [["a", "b"], ["1", "2"]]);
  assert.deepEqual(parseCsv("a\tb\n1\t2"), [["a", "b"], ["1", "2"]]);
});

test("the category column is read, and every skipped row is counted", () => {
  const parsed = parseContactTable(parseCsv(csv));
  assert.equal(parsed.totalRows, 8);
  assert.deepEqual(parsed.rows.map((r) => [r.name, r.category]), [
    ["Camden Council", "government"],
    ["Oak Trust", "organisation"],
  ]);
  assert.deepEqual(parsed.skipped, { emptyCategory: 1, unknownCategory: 1, social: 1, noEmail: 1, noName: 1, duplicate: 1 });
  assert.deepEqual(parsed.unknownValues, ["Widgets"]);
  assert.equal(parsed.rows[0].event_description, "Summer fair, 4 July");
  assert.equal(parsed.rows[1].notes, 'Says "hi"');
  const lines = describeSkipped(parsed.skipped, parsed.unknownValues);
  assert.equal(lines.length, 6);
  assert.match(lines.join("\n"), /unrecognised category \("Widgets"\)/);
});

test("category values are matched strictly, never guessed", () => {
  assert.equal(readCategory(" Government Department "), "government");
  assert.equal(readCategory("Council"), "government");
  assert.equal(readCategory("Charity"), "organisation");
  assert.equal(readCategory("private organisations and charities"), "organisation");
  assert.equal(readCategory("Social media"), "social");
  assert.equal(readCategory(""), "empty");
  assert.equal(readCategory("governmnt"), "unknown");
});

test("a file without the needed columns is refused with a clear message", () => {
  assert.throws(() => parseContactTable(parseCsv("Name,Email\nA,a@b.org")), /category column/);
  assert.throws(() => parseContactTable(parseCsv("Org,Group\nA,gov")), /email column/);
  assert.throws(() => parseContactTable([]), FileError);
  assert.throws(() => parseContactTable(parseCsv("name,email,category")), /no contacts/);
  const big = ["name,email,category", ...Array.from({ length: MAX_UPLOAD_ROWS + 1 }, (_, i) => `n${i},n${i}@x.org,gov`)].join("\n");
  assert.throws(() => parseContactTable(parseCsv(big)), /at most/);
});

function workbook(sheetXml: string, sharedXml: string | null, extra: Record<string, string> = {}): Uint8Array {
  const files: Record<string, Uint8Array> = {
    "xl/workbook.xml": strToU8('<workbook xmlns:r="x"><sheets><sheet name="Contacts" sheetId="1" r:id="rId7"/></sheets></workbook>'),
    "xl/_rels/workbook.xml.rels": strToU8('<Relationships><Relationship Id="rId7" Type="t" Target="worksheets/sheet2.xml"/></Relationships>'),
    "xl/worksheets/sheet2.xml": strToU8(sheetXml),
    "xl/worksheets/sheet1.xml": strToU8("<worksheet><sheetData/></worksheet>"),
  };
  if (sharedXml) files["xl/sharedStrings.xml"] = strToU8(sharedXml);
  for (const [k, v] of Object.entries(extra)) files[k] = strToU8(v);
  return zipSync(files);
}

test("an .xlsx workbook is read from its first sheet, with shared and inline strings", () => {
  const shared =
    '<sst><si><t>Name</t></si><si><t>Email</t></si><si><t>Category</t></si><si><t>Camden &amp; Co</t></si><si><r><t>events@</t></r><r><t>camden.gov.uk</t></r></si><si><t>Government department</t></si></sst>';
  const sheet =
    '<worksheet><sheetData>' +
    '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c></row>' +
    '<row r="2"><c r="A2" t="s"><v>3</v></c><c r="B2" t="s"><v>4</v></c><c r="C2" t="s"><v>5</v></c></row>' +
    '<row r="4"><c r="A4" t="inlineStr"><is><t>Oak Trust</t></is></c><c r="C4" t="inlineStr"><is><t>charity</t></is></c><c r="B4" t="str"><v>hi@oak.org</v></c></row>' +
    "</sheetData></worksheet>";
  const table = readXlsx(workbook(sheet, shared));
  assert.deepEqual(table[0], ["Name", "Email", "Category"]);
  assert.deepEqual(table[1], ["Camden & Co", "events@camden.gov.uk", "Government department"]);
  const parsed = parseContactTable(table);
  assert.deepEqual(parsed.rows.map((r) => [r.name, r.contact, r.category, r.line]), [
    ["Camden & Co", "events@camden.gov.uk", "government", 2],
    ["Oak Trust", "hi@oak.org", "organisation", 4],
  ]);
});

test("a file that is not a workbook is refused", () => {
  assert.throws(() => readXlsx(strToU8("name,email,category")), /\.xlsx/);
  assert.throws(() => readXlsx(zipSync({ "hello.txt": strToU8("hi") })), /no readable sheet/);
});

test("rows follow whichever campaigns exist for their group", () => {
  const campaigns = [
    { key: "A", name: "Government departments", category: "government" },
    { key: "B", name: "Private organisations", category: "organisation" },
    { key: "C", name: "Libraries", category: "government" },
  ];
  assert.equal(chooseCampaign(campaigns, "organisation", "A", null).target?.key, "B");
  assert.equal(chooseCampaign(campaigns, "government", "C", null).target?.key, "C");
  assert.equal(chooseCampaign(campaigns, "government", "B", null).target?.key, "A");
  assert.equal(chooseCampaign(campaigns, "government", "A", "C").target?.key, "C");
  assert.equal(chooseCampaign(campaigns, "government", "A", "B").target?.key, "A");
  assert.equal(chooseCampaign(campaigns.slice(0, 1), "organisation", "A", null).target, null);
  assert.deepEqual(chooseCampaign(campaigns, "government", "A", null).matching.map((c) => c.key), ["A", "C"]);
});

test("headers such as 'Organisation / Organiser Name' and 'Dec 2026 Event Name' are recognised", () => {
  const table = parseCsv(
    [
      "Organisation / Organiser Name,Team / Contact Unit,Email,Category,Dec 2026 Event Name,Event Date / Schedule,Source,Outreach Status,Notes",
      "Belfast City Council,City Events Team,events@belfastcity.gov.uk,Government department,Belfast Christmas Market,Mid Nov – 22 Dec 2026,https://www.belfastcity.gov.uk/events,Not Contacted,",
      ",,,,,,,,",
      "Oak Trust,,hello@oaktrust.org,Private organisation or charity,Winter fair,Throughout Dec 2026,https://oaktrust.org,Not Contacted,checked",
    ].join("\n"),
  );
  const parsed = parseContactTable(table);
  assert.equal(parsed.rows.length, 2);
  assert.equal(parsed.skipped.emptyCategory, 0);
  assert.deepEqual(parsed.rows.map((r) => [r.name, r.category, r.contact]), [
    ["Belfast City Council", "government", "events@belfastcity.gov.uk"],
    ["Oak Trust", "organisation", "hello@oaktrust.org"],
  ]);
  assert.equal(parsed.rows[0].event_description, "Belfast Christmas Market");
  assert.equal(parsed.rows[0].source_url, "https://www.belfastcity.gov.uk/events");
  assert.equal(parsed.rows[1].notes, "checked");
});
