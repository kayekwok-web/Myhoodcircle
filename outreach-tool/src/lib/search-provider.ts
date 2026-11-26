export type SearchHit = { title: string; url: string; snippet: string };

export interface SearchProvider {
  name: "google" | "brave";
  search(query: string, startIndex: number): Promise<SearchHit[]>;
}

export type ProviderState =
  | { configured: true; provider: SearchProvider }
  | { configured: false; provider: null };

const TIMEOUT_MS = 10_000;

async function getJson(url: string, headers: Record<string, string> = {}): Promise<unknown> {
  const res = await fetch(url, {
    headers: { accept: "application/json", ...headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Search provider returned HTTP ${res.status}`);
  return res.json();
}

function asString(v: unknown): string {
  return typeof v === "string" ? v : "";
}

export function googleProvider(apiKey: string, engineId: string): SearchProvider {
  return {
    name: "google",
    async search(query, startIndex) {
      const params = new URLSearchParams({
        key: apiKey,
        cx: engineId,
        q: query,
        num: "10",
        start: String(Math.min(Math.max(startIndex, 1), 91)),
        gl: "uk",
        safe: "active",
      });
      const data = (await getJson(`https://www.googleapis.com/customsearch/v1?${params}`)) as {
        items?: { title?: unknown; link?: unknown; snippet?: unknown }[];
      };
      return (data.items ?? [])
        .map((i) => ({ title: asString(i.title), url: asString(i.link), snippet: asString(i.snippet) }))
        .filter((h) => h.url !== "");
    },
  };
}

export function braveProvider(apiKey: string): SearchProvider {
  return {
    name: "brave",
    async search(query, startIndex) {
      const params = new URLSearchParams({
        q: query,
        count: "10",
        offset: String(Math.min(Math.floor((Math.max(startIndex, 1) - 1) / 10), 9)),
        country: "GB",
        safesearch: "moderate",
      });
      const data = (await getJson(`https://api.search.brave.com/res/v1/web/search?${params}`, {
        "x-subscription-token": apiKey,
      })) as { web?: { results?: { title?: unknown; url?: unknown; description?: unknown }[] } };
      return (data.web?.results ?? [])
        .map((r) => ({ title: asString(r.title), url: asString(r.url), snippet: asString(r.description) }))
        .filter((h) => h.url !== "");
    },
  };
}

/** Key plus engine id selects Google Programmable Search; a key alone selects Brave Search. */
export function getSearchProvider(env: Record<string, string | undefined> = process.env): ProviderState {
  const key = env.OUTREACH_SEARCH_API_KEY?.trim();
  const engine = env.OUTREACH_SEARCH_ENGINE_ID?.trim();
  if (!key) return { configured: false, provider: null };
  if (engine) return { configured: true, provider: googleProvider(key, engine) };
  return { configured: true, provider: braveProvider(key) };
}

export function stripHtml(text: string): string {
  return text.replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
}
