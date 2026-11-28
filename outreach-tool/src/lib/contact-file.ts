import { strFromU8, unzipSync } from "fflate";

/**
 * Reads a contact list (CSV or the first sheet of an .xlsx workbook) into rows.
 * Pure functions with no server or database imports, so the browser can run them:
 * the uploaded file never leaves the user's computer. Only rows the user ticks are
 * sent to the server, and only as ordinary contact records.
 */

export const MAX_UPLOAD_ROWS = 500;
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;

export type UploadCategory = "government" | "organisation";

export type UploadRow = {
  /** Row number in the spreadsheet, where the header is row 1. */
  line: number;
  name: string;
  contact: string;
  category: UploadCategory;
  source_url: string;
  event_description: string;
  notes: string;
};

export type SkippedCounts = {
  emptyCategory: number;
  unknownCategory: number;
  social: number;
  noEmail: number;
  noName: number;
  duplicate: number;
};

export type ParsedFile = {
  rows: UploadRow[];
  skipped: SkippedCounts;
  unknownValues: string[];
  totalRows: number;
};

export class FileError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FileError";
  }
}

export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const firstLine = text.split(/\r\n|\n|\r/, 1)[0] ?? "";
  const unquoted = firstLine.replace(/"[^"]*"/g, "");
  const delimiter = [",", ";", "\t"].reduce((best, d) => (count(unquoted, d) > count(unquoted, best) ? d : best), ",");

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function count(s: string, ch: string): number {
  return s.split(ch).length - 1;
}

const MAX_ENTRY_BYTES = 8 * 1024 * 1024;
const MAX_SHEET_ROWS = 5000;
const MAX_SHEET_COLUMNS = 100;

function decodeXml(s: string): string {
  return s
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h: string) => safeChar(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => safeChar(parseInt(d, 10)))
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

function safeChar(code: number): string {
  return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "";
}

function attr(tag: string, name: string): string | null {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*"([^"]*)"`).exec(tag);
  return m ? decodeXml(m[1]) : null;
}

function textOf(xml: string): string {
  const cleaned = xml.replace(/<rPh\b[\s\S]*?<\/rPh>/g, "");
  let out = "";
  for (const m of cleaned.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)) out += m[1];
  return decodeXml(out);
}

function columnIndex(ref: string): number {
  const letters = /^[A-Za-z]+/.exec(ref)?.[0].toUpperCase() ?? "";
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

/** The first worksheet of an .xlsx workbook as rows of text. */
export function readXlsx(data: Uint8Array): string[][] {
  const wanted = /^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/;
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(data, { filter: (f) => wanted.test(f.name) && f.originalSize <= MAX_ENTRY_BYTES });
  } catch {
    throw new FileError("That file could not be read as an .xlsx workbook. Save it as .xlsx or CSV and try again.");
  }
  const read = (name: string) => (files[name] ? strFromU8(files[name]) : null);

  let sheetPath = "xl/worksheets/sheet1.xml";
  const workbook = read("xl/workbook.xml");
  const rels = read("xl/_rels/workbook.xml.rels");
  if (workbook && rels) {
    const first = /<sheet\b[^>]*>/.exec(workbook)?.[0];
    const rid = first ? attr(first, "r:id") : null;
    for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) {
      if (rid && attr(m[0], "Id") === rid) {
        const target = (attr(m[0], "Target") ?? "").replace(/^\//, "");
        if (target) sheetPath = target.startsWith("xl/") ? target : `xl/${target}`;
      }
    }
  }
  const sheet = read(sheetPath);
  if (sheet === null) throw new FileError("That workbook has no readable sheet. Save it as .xlsx or CSV and try again.");

  const shared: string[] = [];
  const sharedXml = read("xl/sharedStrings.xml");
  if (sharedXml) {
    for (const m of sharedXml.matchAll(/<si\s*\/>|<si\b[^>]*>([\s\S]*?)<\/si>/g)) shared.push(m[1] === undefined ? "" : textOf(m[1]));
  }

  const table: string[][] = [];
  let rowNumber = 0;
  for (const rm of sheet.matchAll(/<row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/row>)/g)) {
    const given = attr(rm[1], "r");
    rowNumber = given ? Number(given) - 1 : rowNumber + 1;
    if (!(rowNumber >= 0) || rowNumber >= MAX_SHEET_ROWS) continue;
    const cells: string[] = [];
    let col = -1;
    for (const cm of (rm[2] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const ref = attr(cm[1], "r");
      col = ref ? columnIndex(ref) : col + 1;
      if (col < 0 || col >= MAX_SHEET_COLUMNS) continue;
      const type = attr(cm[1], "t");
      const inner = cm[2] ?? "";
      let value = "";
      if (type === "inlineStr") value = textOf(/<is\b[\s\S]*?<\/is>/.exec(inner)?.[0] ?? "");
      else {
        const v = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(inner)?.[1];
        if (v !== undefined) value = type === "s" ? (shared[Number(v)] ?? "") : decodeXml(v);
      }
      while (cells.length < col) cells.push("");
      cells[col] = value;
    }
    while (table.length < rowNumber) table.push([]);
    table[rowNumber] = cells;
  }
  return table;
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "");

const HEADERS = {
  category: ["category", "type", "group", "sector", "organisationtype", "organizationtype", "orgtype", "categorytype"],
  name: ["name", "organisation", "organization", "organisationname", "organizationname", "orgname", "company", "department", "contactname",
    "organisationorganisername", "organisationorganizername", "organisername", "organizername", "organiser", "organizer"],
  contact: ["email", "emailaddress", "contactemail", "email1", "contact", "mail"],
  source_url: ["website", "url", "source", "sourceurl", "web", "site", "webaddress"],
  event_description: ["event", "events", "eventdescription", "eventdetails", "eventname"],
  notes: ["notes", "note", "comments", "comment"],
} as const;

const GOVERNMENT_VALUES = new Set([
  "government", "governmentdepartment", "governmentdepartments", "gov", "govt", "council", "councils",
  "localauthority", "localgovernment", "publicbody", "publicsector",
]);
const ORGANISATION_VALUES = new Set([
  "organisation", "organisations", "organization", "organizations", "privateorganisation", "privateorganisations",
  "privateorganization", "privateorganizations", "privateorganisationorcharity", "privateorganisationsandcharities",
  "privateorganisationcharity", "charity", "charities", "private", "org", "orgs", "business", "company",
]);
const SOCIAL_VALUES = new Set(["social", "socialmedia", "socialmediaindividual", "individual"]);

export type CategoryReading = UploadCategory | "social" | "empty" | "unknown";

/** Reads the category cell. Only clear matches count, so a typo is never emailed as the wrong group. */
export function readCategory(value: string): CategoryReading {
  const key = norm(value);
  if (!key) return "empty";
  if (GOVERNMENT_VALUES.has(key)) return "government";
  if (ORGANISATION_VALUES.has(key)) return "organisation";
  if (SOCIAL_VALUES.has(key)) return "social";
  return "unknown";
}

export function parseContactTable(table: string[][]): ParsedFile {
  const lines = table.map((cells, i) => ({ cells, line: i + 1 })).filter((r) => r.cells.some((c) => c.trim() !== ""));
  if (lines.length === 0) throw new FileError("The file is empty.");
  const header = lines[0].cells.map(norm);
  const find = (names: readonly string[]) => {
    for (const n of names) {
      const at = header.indexOf(n);
      if (at >= 0) return at;
    }
    // Headers that carry a year or a prefix, such as "Dec 2026 Event Name", still match on their ending.
    for (const n of names) {
      if (n.length < 9) continue;
      const at = header.findIndex((h) => h.endsWith(n));
      if (at >= 0) return at;
    }
    return -1;
  };
  const col = {
    category: find(HEADERS.category),
    name: find(HEADERS.name),
    contact: find(HEADERS.contact),
    source_url: find(HEADERS.source_url),
    event_description: find(HEADERS.event_description),
    notes: find(HEADERS.notes),
  };
  const missing = [
    col.category < 0 ? "category" : "",
    col.name < 0 ? "name" : "",
    col.contact < 0 ? "email" : "",
  ].filter(Boolean);
  if (missing.length > 0) {
    const found = lines[0].cells.map((c) => c.trim()).filter(Boolean).slice(0, 8).join(", ");
    throw new FileError(
      `The first row needs a ${missing.join(", ")} column header. Columns found: ${found || "none"}. Use name, email and category, and optionally website, event and notes.`,
    );
  }
  const body = lines.slice(1);
  if (body.length === 0) throw new FileError("The file has a header row but no contacts.");
  if (body.length > MAX_UPLOAD_ROWS) {
    throw new FileError(`The file has ${body.length} rows. Upload at most ${MAX_UPLOAD_ROWS} at a time.`);
  }

  const skipped: SkippedCounts = { emptyCategory: 0, unknownCategory: 0, social: 0, noEmail: 0, noName: 0, duplicate: 0 };
  const unknownValues = new Set<string>();
  const seen = new Set<string>();
  const rows: UploadRow[] = [];
  const cell = (cells: string[], at: number) => (at >= 0 ? (cells[at] ?? "").trim() : "");

  for (const { cells, line } of body) {
    const reading = readCategory(cell(cells, col.category));
    if (reading === "empty") {
      skipped.emptyCategory++;
      continue;
    }
    if (reading === "unknown") {
      skipped.unknownCategory++;
      unknownValues.add(cell(cells, col.category).slice(0, 40));
      continue;
    }
    if (reading === "social") {
      skipped.social++;
      continue;
    }
    const contact = cell(cells, col.contact).toLowerCase();
    if (!contact.includes("@")) {
      skipped.noEmail++;
      continue;
    }
    const name = cell(cells, col.name);
    if (!name) {
      skipped.noName++;
      continue;
    }
    if (seen.has(contact)) {
      skipped.duplicate++;
      continue;
    }
    seen.add(contact);
    rows.push({
      line,
      name,
      contact,
      category: reading,
      source_url: cell(cells, col.source_url),
      event_description: cell(cells, col.event_description),
      notes: cell(cells, col.notes),
    });
  }
  return { rows, skipped, unknownValues: [...unknownValues].slice(0, 5), totalRows: body.length };
}

export function skippedTotal(s: SkippedCounts): number {
  return s.emptyCategory + s.unknownCategory + s.social + s.noEmail + s.noName + s.duplicate;
}

/** One line per reason, for showing the user why rows were left out. */
export function describeSkipped(s: SkippedCounts, unknownValues: string[]): string[] {
  const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
  const out: string[] = [];
  if (s.emptyCategory) out.push(`${plural(s.emptyCategory, "row has", "rows have")} an empty category`);
  if (s.unknownCategory) {
    const values = unknownValues.length ? ` (${unknownValues.map((v) => `"${v}"`).join(", ")})` : "";
    out.push(`${plural(s.unknownCategory, "row has", "rows have")} an unrecognised category${values}`);
  }
  if (s.social) out.push(`${plural(s.social, "social media row", "social media rows")} (never emailed)`);
  if (s.noEmail) out.push(`${plural(s.noEmail, "row has", "rows have")} no email address`);
  if (s.noName) out.push(`${plural(s.noName, "row has", "rows have")} no name`);
  if (s.duplicate) out.push(`${plural(s.duplicate, "row repeats", "rows repeat")} an email address earlier in the file`);
  return out;
}

export async function readContactFile(file: File): Promise<ParsedFile> {
  if (file.size > MAX_UPLOAD_BYTES) throw new FileError("That file is larger than 2 MB. Upload a smaller list.");
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".xlsx")) return parseContactTable(readXlsx(new Uint8Array(await file.arrayBuffer())));
  if (lower.endsWith(".xls")) throw new FileError("Old .xls files are not supported. Save the sheet as .xlsx or CSV and try again.");
  if (lower.endsWith(".csv") || lower.endsWith(".txt") || file.type === "text/csv") return parseContactTable(parseCsv(await file.text()));
  throw new FileError("Choose a .csv or .xlsx file.");
}

export type CampaignChoice = { key: string; name: string; category: string };

/**
 * Which campaign takes a set of uploaded rows. It follows whatever campaigns exist: those aimed at
 * the rows' group. With several, the user's pick wins, then the campaign they are already on, then the first.
 */
export function chooseCampaign<T extends CampaignChoice>(
  campaigns: T[],
  group: UploadCategory,
  currentKey: string,
  pickedKey: string | null,
): { matching: T[]; target: T | null } {
  const matching = campaigns.filter((c) => c.category === group);
  const target = matching.find((c) => c.key === pickedKey) ?? matching.find((c) => c.key === currentKey) ?? matching[0] ?? null;
  return { matching, target };
}
