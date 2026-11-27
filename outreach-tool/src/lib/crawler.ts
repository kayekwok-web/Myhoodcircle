import { sql } from "./db.ts";
import { saveFoundContact, type ContactInput, type IncorporationFields } from "./contacts.ts";
import { detectIncorporation } from "./incorporation.ts";
import { LIMITS } from "./constants.ts";
import {
  extractRoleEmails,
  findEventHint,
  guessCategory,
  linkMentionsGovUk,
  pageTitle,
  parseSocialUrl,
  visibleText,
} from "./extract.ts";
import { GuardError, isSocialHost, validatePublicUrl } from "./net-guard.ts";
import { isUrlAllowedByRobots } from "./robots.ts";
import { fetchPublicPage } from "./safe-fetch.ts";
import { getSearchProvider, stripHtml, type SearchHit, type SearchProvider } from "./search-provider.ts";

export type FoundItem = {
  name: string;
  category: string;
  contact: string;
  sourceUrl: string;
  event: string;
  note: string;
  incorporation: string;
  incorporationNote: string;
  outcome: "added" | "updated" | "duplicate";
};

export type SearchOutcome =
  | { ok: true; query: string; provider: string; startIndex: number; nextStart: number; hits: number; added: number; items: FoundItem[] }
  | { ok: false; error: string };

export function buildQuery(scope: string, collect: string): string {
  const base = scope.replace(/\s+/g, " ").trim().slice(0, 150);
  const wantsEvents = /event/i.test(collect);
  return `${base} contact email${wantsEvents ? " events" : ""}`.slice(0, 220);
}

type PageResult = { emails: string[]; title: string; event: string; note: string; finalUrl: string; text: string };
type Found = { input: ContactInput; incorporation: IncorporationFields };

async function readPage(rawUrl: string, wantEvents: boolean, deadline: number): Promise<PageResult> {
  const empty: PageResult = { emails: [], title: "", event: "", note: "", finalUrl: rawUrl, text: "" };
  if (Date.now() > deadline) return { ...empty, note: "Skipped: search time budget used up." };
  let url: URL;
  try {
    url = validatePublicUrl(rawUrl);
  } catch (e) {
    return { ...empty, note: `Page not read: ${(e as Error).message}.` };
  }
  if (isSocialHost(url.hostname)) return { ...empty, note: "Social media page not read." };
  if (!(await isUrlAllowedByRobots(url))) return { ...empty, note: "Page not read: the site's robots.txt asks bots to stay away." };
  try {
    const page = await fetchPublicPage(url.toString());
    if (page.status >= 400) return { ...empty, note: `Page not read: HTTP ${page.status}.` };
    const emails = extractRoleEmails(page.body, page.url).map((e) => e.email);
    const text = visibleText(page.body).slice(0, 30_000);
    let contactLink = "";
    if (emails.length === 0) {
      const m = /href=["']([^"'#]*contact[^"'#]*)["']/i.exec(page.body);
      if (m) {
        try {
          contactLink = new URL(m[1], page.url).toString();
        } catch {
          contactLink = "";
        }
      }
    }
    const result: PageResult = {
      emails,
      title: pageTitle(page.body),
      event: wantEvents ? findEventHint(text) : "",
      note: "",
      finalUrl: page.url,
      text,
    };
    if (emails.length === 0 && contactLink) {
      const contactUrl = new URL(contactLink);
      if (contactUrl.hostname === new URL(page.url).hostname && contactUrl.pathname !== url.pathname) {
        const second = await readPage(contactLink, false, deadline).catch(() => empty);
        result.emails = second.emails;
        if (second.emails.length) result.note = "Email found on the organisation's contact page.";
      }
    }
    return result;
  } catch (e) {
    const msg = e instanceof GuardError ? e.message : "could not be fetched";
    return { ...empty, note: `Page not read: ${msg}.` };
  }
}

async function processHit(hit: SearchHit, wantEvents: boolean, deadline: number): Promise<Found[]> {
  const title = stripHtml(hit.title);
  const snippet = stripHtml(hit.snippet);
  let host = "";
  try {
    host = new URL(hit.url).hostname;
  } catch {
    return [];
  }
  const eventFromSnippet = wantEvents ? findEventHint(`${title}. ${snippet}`) : "";

  if (isSocialHost(host)) {
    const account = parseSocialUrl(hit.url);
    if (!account) return [];
    const display = title.split(/\s[|\-–—·]\s/)[0]?.trim() || account.handle;
    if (linkMentionsGovUk(hit.url)) {
      return [
        {
          input: {
            category: "government",
            name: display.slice(0, 160),
            contact: "",
            source_url: hit.url,
            event_description: eventFromSnippet,
            notes: `Classified as government because the link contains gov.uk. Account ${account.label} taken from the URL and search snippet only. The social media page was not opened, so no email was found. Add one manually if you find it.`,
          },
          incorporation: { status: "unknown", signals: "Link contains gov.uk. The social media page was not opened. Incorporation not assessed." },
        },
      ];
    }
    return [
      {
        input: {
          category: "social",
          name: display.slice(0, 160),
          contact: account.label,
          source_url: hit.url,
          event_description: eventFromSnippet,
          notes: "Account name taken from the URL and search snippet only. The social media page was not opened.",
        },
        incorporation: { status: "unknown", signals: "Social media account, never emailed. Incorporation not assessed." },
      },
    ];
  }

  const page = await readPage(hit.url, wantEvents, deadline);
  const name = page.title || title.split(/\s[|\-–—·]\s/)[0]?.trim() || host;
  const category = guessCategory(page.finalUrl, `${title} ${name}`) as ContactInput["category"];
  const event = page.event || eventFromSnippet;
  const base = {
    category,
    name: name.slice(0, 160),
    source_url: page.finalUrl,
    event_description: event,
  };
  const detected = detectIncorporation({ name: base.name, url: page.finalUrl, text: `${snippet} ${page.text}` });
  const incorporation: IncorporationFields = { status: detected.status, signals: detected.note };
  if (page.emails.length === 0) {
    return [
      {
        input: {
          ...base,
          contact: "",
          notes: page.note || "No role or organisation email printed on the page. Add one manually if you find it.",
        },
        incorporation,
      },
    ];
  }
  return page.emails.slice(0, 2).map((email) => ({
    input: {
      ...base,
      contact: email,
      notes: page.note || "Role or organisation email printed on the organisation's own page.",
    },
    incorporation,
  }));
}

async function searchesToday(): Promise<number> {
  const rows = await sql<{ n: string }>(
    "select count(*) as n from search_runs where created_at >= date_trunc('day', now() at time zone 'utc') at time zone 'utc'",
  );
  return Number(rows[0].n);
}

export async function runSearch(input: {
  scope: string;
  collect: string;
  startIndex: number;
  provider?: SearchProvider;
}): Promise<SearchOutcome> {
  const scope = input.scope.trim();
  if (scope.length < 3) return { ok: false, error: "Type a search scope of at least three characters." };
  const state = input.provider
    ? ({ configured: true, provider: input.provider } as const)
    : getSearchProvider();
  if (!state.configured) return { ok: false, error: "Search provider not configured." };
  if ((await searchesToday()) >= LIMITS.maxSearchesPerDay) {
    return { ok: false, error: `Daily search limit of ${LIMITS.maxSearchesPerDay} reached. Try again tomorrow.` };
  }
  const startIndex = Math.min(Math.max(1, Math.floor(input.startIndex) || 1), 91);
  const query = buildQuery(scope, input.collect);
  let hits: SearchHit[];
  try {
    hits = await state.provider.search(query, startIndex);
  } catch (e) {
    const message = e instanceof Error ? e.message.replace(/key=[^&\s]+/gi, "key=***") : "Search failed";
    return { ok: false, error: `The search provider failed: ${message}` };
  }
  const wantEvents = /event/i.test(input.collect);
  const deadline = Date.now() + 40_000;
  const items: FoundItem[] = [];
  let added = 0;

  const queue = hits.slice(0, 10);
  const results: Found[][] = new Array(queue.length);
  let cursor = 0;
  const worker = async () => {
    while (cursor < queue.length) {
      const i = cursor++;
      results[i] = await processHit(queue[i], wantEvents, deadline).catch(() => []);
    }
  };
  await Promise.all([worker(), worker(), worker()]);

  for (const group of results) {
    for (const found of group ?? []) {
      const c = found.input;
      const saved = await saveFoundContact(c, found.incorporation);
      if (saved.created) added++;
      items.push({
        name: c.name,
        category: c.category,
        contact: c.contact,
        sourceUrl: c.source_url,
        event: c.event_description,
        note: c.notes,
        incorporation: found.incorporation.status,
        incorporationNote: found.incorporation.signals,
        outcome: saved.created ? "added" : saved.eventAdded ? "updated" : "duplicate",
      });
    }
  }
  await sql(
    "insert into search_runs (scope, collect, query, start_index, provider, found, added) values ($1, $2, $3, $4, $5, $6, $7)",
    [scope, input.collect.slice(0, 500), query, startIndex, state.provider.name, items.length, added],
  );
  return {
    ok: true,
    query,
    provider: state.provider.name,
    startIndex,
    nextStart: Math.min(startIndex + 10, 91),
    hits: queue.length,
    added,
    items,
  };
}
