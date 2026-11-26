import { BOT_NAME, fetchPublicPage } from "./safe-fetch.ts";

type Rule = { allow: boolean; pattern: string };
export type RobotsRules = { rules: Rule[]; blockAll: boolean };

export const ALLOW_ALL: RobotsRules = { rules: [], blockAll: false };
export const BLOCK_ALL: RobotsRules = { rules: [], blockAll: true };

export function parseRobots(text: string, agent = BOT_NAME): RobotsRules {
  const token = agent.toLowerCase();
  const groups: { agents: string[]; rules: Rule[] }[] = [];
  let current: { agents: string[]; rules: Rule[] } | null = null;
  let lastWasAgent = false;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    if (!line) continue;
    const idx = line.indexOf(":");
    if (idx < 0) continue;
    const field = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (field === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (field === "allow") current.rules.push({ allow: true, pattern: value });
    else if (field === "disallow") current.rules.push({ allow: false, pattern: value });
  }
  const specific = groups.filter((g) => g.agents.some((a) => a !== "*" && token.includes(a)));
  const chosen = specific.length ? specific : groups.filter((g) => g.agents.includes("*"));
  const rules = chosen.flatMap((g) => g.rules).filter((r) => r.pattern !== "");
  return { rules, blockAll: false };
}

function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith("$");
  const body = anchored ? pattern.slice(0, -1) : pattern;
  const re = new RegExp(
    `^${body.split("*").map((p) => p.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}${anchored ? "$" : ""}`,
  );
  return re.test(path);
}

export function isPathAllowed(robots: RobotsRules, path: string): boolean {
  if (robots.blockAll) return false;
  let best: Rule | null = null;
  for (const rule of robots.rules) {
    if (!matches(rule.pattern, path)) continue;
    if (
      !best ||
      rule.pattern.length > best.pattern.length ||
      (rule.pattern.length === best.pattern.length && rule.allow && !best.allow)
    ) {
      best = rule;
    }
  }
  return best ? best.allow : true;
}

const cache = new Map<string, { at: number; rules: RobotsRules }>();
const TTL_MS = 60 * 60 * 1000;

export async function robotsFor(origin: string): Promise<RobotsRules> {
  const hit = cache.get(origin);
  if (hit && Date.now() - hit.at < TTL_MS) return hit.rules;
  let rules: RobotsRules;
  try {
    const res = await fetchPublicPage(`${origin}/robots.txt`, {
      accept: /./,
      maxBytes: 200_000,
      timeoutMs: 6000,
    });
    if (res.status >= 500) rules = BLOCK_ALL;
    else if (res.status >= 400) rules = ALLOW_ALL;
    else rules = parseRobots(res.body);
  } catch {
    rules = BLOCK_ALL;
  }
  cache.set(origin, { at: Date.now(), rules });
  return rules;
}

export async function isUrlAllowedByRobots(url: URL): Promise<boolean> {
  const rules = await robotsFor(url.origin);
  return isPathAllowed(rules, `${url.pathname}${url.search}`);
}
