export type RecipientType = "gov" | "business";

export type RecipientRow = { org_name: string; email: string; type: RecipientType };

export type ParseResult = {
  rows: RecipientRow[];
  rejected: { line: number; reason: string }[];
  duplicates: number;
};

const EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;

export function normaliseEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function emailDomain(email: string): string {
  return normaliseEmail(email).split("@").pop() ?? "";
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else field += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else field += ch;
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((cell) => cell.trim() !== ""));
}

export function parseRecipients(csv: string): ParseResult {
  const table = parseCsv(csv);
  const header = (table.shift() ?? []).map((h) => h.trim().toLowerCase());
  const col = (name: string) => header.indexOf(name);
  const [orgAt, emailAt, typeAt] = [col("org_name"), col("email"), col("type")];
  if (orgAt < 0 || emailAt < 0 || typeAt < 0) {
    throw new Error("CSV needs the columns org_name, email and type.");
  }
  const rows: RecipientRow[] = [];
  const rejected: ParseResult["rejected"] = [];
  const seen = new Set<string>();
  let duplicates = 0;
  table.forEach((cells, index) => {
    const line = index + 2;
    const org_name = (cells[orgAt] ?? "").trim();
    const email = normaliseEmail(cells[emailAt] ?? "");
    const type = (cells[typeAt] ?? "").trim().toLowerCase();
    if (org_name === "") return void rejected.push({ line, reason: "org_name is empty" });
    if (!EMAIL.test(email)) return void rejected.push({ line, reason: `invalid email "${email}"` });
    if (type !== "gov" && type !== "business") {
      return void rejected.push({ line, reason: `type must be gov or business, got "${type}"` });
    }
    if (seen.has(email)) {
      duplicates++;
      return;
    }
    seen.add(email);
    rows.push({ org_name, email, type });
  });
  return { rows, rejected, duplicates };
}
