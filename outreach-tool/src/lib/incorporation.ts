import { GOV_HOST } from "./extract.ts";
import type { Incorporation } from "./constants.ts";

export type IncorporationResult = {
  status: Incorporation;
  signals: string[];
  /** The signals as one short sentence-style note for storage and display. */
  note: string;
};

export type IncorporationInput = {
  name: string;
  url?: string;
  /** Visible page text (or a snippet). Only the first part is examined. */
  text?: string;
};

const CHECK_CH = "Check Companies House to confirm.";
const CHECK_CC = "Check the Charity Commission register to confirm.";

const SUFFIX = /\b(?:ltd|limited|plc|llp|cic|c\.i\.c\.|l\.l\.p\.)\b\.?(?=\s*(?:$|[-|,:–—()]))/i;
const CIO_NAME = /\b(?:cio|charitable incorporated organisation)\b(?=\s*(?:$|[-|,:–—()]))/i;
const COUNCIL_NAME =
  /\b(?:county|district|borough|city|town|parish|unitary|metropolitan|city and county|combined authority)\s+council\b|\bcouncil\s+of\s+the\s+(?:county|borough|city)\b/i;
const NHS_NAME = /\bnhs\b/i;
const LOCAL_GOV_WORDS = /\b(?:county|borough|district)\b/i;

const COMPANY_NUMBER_RES = [
  /\bcompany\s+(?:registration\s+)?(?:no\.?|number|reg\.?\s*no\.?)\s*:?\s*((?:SC|NI|OC|SO|NC)?\d{6,8})\b/i,
  /\bregistered\s+in\s+(?:england|scotland|wales|northern ireland)[^.]{0,80}?(?:no\.?|number)\s*:?\s*((?:SC|NI|OC|SO|NC)?\d{6,8})\b/i,
];
const CHARITY_NUMBER = /\b(?:registered\s+)?charity\s+(?:registration\s+)?(?:no\.?|number|reg\.?\s*no\.?)\s*:?\s*((?:SC|NIC)?\d{5,8})\b/i;
const CIO_TEXT = /\bcharitable incorporated organisation\b/i;
const CIO_WITH_NUMBER = /\bCIO\b/;
const COMPANY_CHARITY_TEXT = /\b(?:company limited by guarantee|registered company|limited by guarantee|charitable company)\b/i;
const COPYRIGHT_COMPANY = /(?:©|&copy;|copyright)[^.\n]{0,80}?\b(?:ltd|limited|plc|llp)\b/i;

const EXPLICIT_UNINCORPORATED = /\b(?:sole trader|self[- ]employed|unincorporated(?: association| group| charity)?|ordinary partnership|informal group)\b/i;
const UNINCORPORATED_NAME = /\b(?:trust|association|club|society|friends of|group|network)\b/i;
const REGISTERED_SOCIETY = /\b(?:community benefit society|co-?operative society|industrial and provident|registered society)\b/i;
const TEXT_LIMIT = 30_000;

function hostOf(url: string | undefined): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}

const done = (status: Incorporation, signals: string[]): IncorporationResult => ({
  status,
  signals,
  note: signals.join(" ").slice(0, 500),
});

/**
 * A conservative hint about whether an organisation is incorporated.
 * It marks "incorporated" only on clear signals, "unincorporated" on clear
 * unincorporated wording, and otherwise says "unknown". It is not a legal finding.
 */
export function detectIncorporation(input: IncorporationInput): IncorporationResult {
  const name = input.name.replace(/\s+/g, " ").trim();
  const text = (input.text ?? "").slice(0, TEXT_LIMIT);
  const host = hostOf(input.url);

  const strong: string[] = [];
  const explicit: string[] = [];
  const weak: string[] = [];
  const notes: string[] = [];

  if (host && GOV_HOST.test(host)) strong.push(`Government web address (${host}).`);
  if (COUNCIL_NAME.test(name)) strong.push("Name is a local council.");
  if (NHS_NAME.test(name)) strong.push("Name refers to the NHS.");
  if (strong.length > 0) return done("incorporated", [...strong, "Public body."]);

  if (EXPLICIT_UNINCORPORATED.test(name) || EXPLICIT_UNINCORPORATED.test(text)) {
    explicit.push(`Page or name says "${(EXPLICIT_UNINCORPORATED.exec(name) ?? EXPLICIT_UNINCORPORATED.exec(text))![0].toLowerCase()}".`);
  }

  const incorporated: string[] = [];
  const suffix = SUFFIX.exec(name);
  if (suffix) incorporated.push(`Name ends in "${suffix[0].replace(/\.$/, "")}". ${CHECK_CH}`);
  if (CIO_NAME.test(name)) incorporated.push(`Name says CIO. ${CHECK_CC}`);
  for (const re of COMPANY_NUMBER_RES) {
    const m = re.exec(text);
    if (m) {
      incorporated.push(`Companies House number ${m[1].toUpperCase()} printed on the page. ${CHECK_CH}`);
      break;
    }
  }
  if (CIO_TEXT.test(text)) incorporated.push(`Page says "charitable incorporated organisation". ${CHECK_CC}`);
  const charity = CHARITY_NUMBER.exec(text);
  if (charity) {
    if (CIO_WITH_NUMBER.test(text)) incorporated.push(`Charity number ${charity[1]} with CIO wording. ${CHECK_CC}`);
    else if (COMPANY_CHARITY_TEXT.test(text)) incorporated.push(`Charity number ${charity[1]} with company wording. ${CHECK_CH}`);
    else notes.push(`Charity number ${charity[1]} but no CIO or company wording. ${CHECK_CC}`);
  }
  if (incorporated.length === 0 && COPYRIGHT_COMPANY.test(text)) {
    incorporated.push(`Copyright line names a Ltd, Limited, plc or LLP. ${CHECK_CH}`);
  }

  if (explicit.length > 0 && incorporated.length > 0) {
    return done("unknown", [
      ...explicit,
      ...incorporated,
      "The signals conflict, so please check by hand.",
    ]);
  }
  if (explicit.length > 0) return done("unincorporated", explicit);
  if (incorporated.length > 0) return done("incorporated", incorporated);

  if (REGISTERED_SOCIETY.test(`${name} ${text}`)) {
    return done("unknown", ["Registered society wording found, which can be incorporated. Check the Financial Conduct Authority register."]);
  }
  const word = UNINCORPORATED_NAME.exec(name);
  if (word) {
    weak.push(`Name says "${word[0].toLowerCase()}" with no incorporation wording on the page.`);
    if (charity) weak.push(`Charity number ${charity[1]} with no CIO or company wording looks like an unincorporated charity.`);
    return done("unincorporated", weak);
  }

  if (LOCAL_GOV_WORDS.test(name)) {
    notes.push('Name has "county", "borough" or "district" but no council wording, so it is not treated as a public body.');
  }
  if (notes.length === 0) notes.push("No clear incorporation signals found. Check Companies House.");
  return done("unknown", notes);
}
