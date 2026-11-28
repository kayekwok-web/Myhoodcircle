import { isSocialHost } from "./net-guard.ts";

const ROLE_WORDS = new Set([
  "info", "information", "enquiries", "enquiry", "inquiries", "inquiry", "contact", "contactus",
  "hello", "hi", "office", "admin", "administration", "events", "event", "communications", "comms",
  "community", "communities", "marketing", "press", "media", "general", "reception", "mail", "post",
  "customerservice", "customerservices", "customer", "service", "services", "support", "team",
  "bookings", "booking", "volunteer", "volunteers", "volunteering", "committee", "secretary",
  "clerk", "townclerk", "parishclerk", "democracy", "democratic", "council", "councillors",
  "engagement", "outreach", "partnerships", "projects", "programmes", "programme", "activities",
  "culture", "cultural", "arts", "leisure", "libraries", "library", "museums", "museum", "parks",
  "tourism", "visitor", "visitors", "wellbeing", "health", "youth", "families", "family", "seniors",
  "planning", "licensing", "licences", "economic", "development", "regeneration", "town", "centre",
  "center", "hub", "club", "group", "friends", "trust", "charity", "fundraising", "donations",
  "membership", "members", "welcome", "the", "and", "dept", "department", "commsteam", "eventsteam",
  "communityteam", "reception1",
]);

export const FREE_MAIL = new Set([
  "gmail.com", "googlemail.com", "yahoo.com", "yahoo.co.uk", "hotmail.com", "hotmail.co.uk",
  "outlook.com", "live.com", "live.co.uk", "msn.com", "icloud.com", "me.com", "aol.com",
  "btinternet.com", "btopenworld.com", "sky.com", "virginmedia.com", "talktalk.net", "ntlworld.com",
  "protonmail.com", "proton.me", "gmx.com", "mail.com", "zoho.com", "yandex.com",
]);

const MULTI_PART_SUFFIXES = new Set([
  "co.uk", "org.uk", "gov.uk", "ac.uk", "nhs.uk", "sch.uk", "police.uk", "ltd.uk", "plc.uk",
  "me.uk", "net.uk", "mod.uk", "parliament.uk", "com.au", "co.nz", "org.au", "gov.scot", "gov.wales",
]);

/** Approximate registrable domain; good enough to compare an email domain with a page host. */
export function registrableDomain(host: string): string {
  const labels = host.toLowerCase().replace(/\.$/, "").split(".").filter(Boolean);
  if (labels.length <= 2) return labels.join(".");
  const lastTwo = labels.slice(-2).join(".");
  if (MULTI_PART_SUFFIXES.has(lastTwo)) return labels.slice(-3).join(".");
  return lastTwo;
}

export function isRoleLocalPart(local: string): boolean {
  const lower = local.toLowerCase();
  if (lower.length > 40) return false;
  const tokens = lower.split(/[._\-+]/).filter(Boolean);
  if (tokens.length === 0 || tokens.length > 3) return false;
  return tokens.every((t) => {
    const word = t.replace(/\d{1,2}$/, "");
    return word === "" || ROLE_WORDS.has(word);
  });
}

const BLOCKED_LOCALS = new Set(["noreply", "no-reply", "donotreply", "do-not-reply", "postmaster", "webmaster", "abuse", "root", "privacy", "dpo", "gdpr", "unsubscribe"]);

const EMAIL_RE = /[a-z0-9][a-z0-9._%+-]{0,63}@(?:[a-z0-9-]+\.)+[a-z]{2,24}/gi;

export function decodeEntities(input: string): string {
  return input
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => safeFromCodePoint(Number.parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => safeFromCodePoint(Number.parseInt(d, 10)))
    .replace(/&commat;|&#64;/gi, "@")
    .replace(/&period;/gi, ".")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#39;/gi, "'");
}

function safeFromCodePoint(n: number): string {
  if (!Number.isFinite(n) || n < 0 || n > 0x10ffff) return "";
  try {
    return String.fromCodePoint(n);
  } catch {
    return "";
  }
}

export type ExtractedEmail = { email: string; source: "mailto" | "text" };

/**
 * Role or organisation addresses printed on the page, on a domain that belongs
 * to the same site. Never guesses an address and never keeps personal named
 * addresses or free-mail addresses.
 */
export function extractRoleEmails(html: string, pageUrl: string): ExtractedEmail[] {
  let host: string;
  try {
    host = new URL(pageUrl).hostname;
  } catch {
    return [];
  }
  const siteDomain = registrableDomain(host);
  const withoutScripts = html.replace(/<(script|style|noscript)[\s\S]*?<\/\1>/gi, " ");
  const decoded = decodeEntities(withoutScripts);
  const found = new Map<string, ExtractedEmail>();

  const consider = (raw: string, source: ExtractedEmail["source"]) => {
    const email = raw.toLowerCase().replace(/^[.%+-]+|[.]+$/g, "");
    const at = email.indexOf("@");
    if (at < 1) return;
    const local = email.slice(0, at);
    const domain = email.slice(at + 1);
    if (BLOCKED_LOCALS.has(local) || !isRoleLocalPart(local)) return;
    if (FREE_MAIL.has(domain)) return;
    if (/\.(png|jpe?g|gif|svg|webp|css|js)$/.test(domain)) return;
    if (registrableDomain(domain) !== siteDomain) return;
    const existing = found.get(email);
    if (!existing || source === "mailto") found.set(email, { email, source });
  };

  for (const m of decoded.matchAll(/mailto:([^"'?\s>]+)/gi)) {
    let value = m[1];
    try {
      value = decodeURIComponent(value);
    } catch {
      /* keep raw */
    }
    for (const e of value.match(EMAIL_RE) ?? []) consider(e, "mailto");
  }
  const text = decoded.replace(/<[^>]+>/g, " ");
  for (const e of text.match(EMAIL_RE) ?? []) consider(e, "text");
  return [...found.values()];
}

export function pageTitle(html: string): string {
  const site = /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)["']/i.exec(html)
    ?? /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:site_name["']/i.exec(html);
  if (site) return cleanTitle(decodeEntities(site[1]));
  const title = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html);
  return title ? cleanTitle(decodeEntities(title[1])) : "";
}

export function cleanTitle(raw: string): string {
  const text = raw.replace(/\s+/g, " ").trim();
  const parts = text.split(/\s[|\-–—·:]\s/).map((p) => p.trim()).filter(Boolean);
  const generic = /^(home|homepage|welcome|contact( us)?|about( us)?|events?|official website|main)$/i;
  const best = parts.find((p) => !generic.test(p)) ?? parts[0] ?? text;
  return best.slice(0, 120);
}

export function visibleText(html: string): string {
  return decodeEntities(
    html
      .replace(/<(script|style|noscript|svg)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>|<\/(p|div|li|h\d|tr|section|article)>/gi, ". ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

const EVENT_WORDS = /\b(event|events|open day|fair|festival|workshop|coffee morning|fete|fête|exhibition|market|concert|meeting|session|class|walk|sale|show)\b/i;
const MONTHS = "jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
const DATE_RE = new RegExp(
  `\\b(\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTHS})\\b|(?:${MONTHS})\\s+\\d{1,2}(?:st|nd|rd|th)?\\b|(?:mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?|sun)(?:day)?\\s+\\d{1,2}|\\b\\d{1,2}/\\d{1,2}/\\d{2,4}\\b)`,
  "i",
);

/** A short sentence that mentions an event together with a date, if the text has one. */
export function findEventHint(text: string): string {
  const sentences = text.split(/(?<=[.!?])\s+|\s{2,}/).map((s) => s.trim()).filter((s) => s.length > 12);
  for (const s of sentences) {
    if (EVENT_WORDS.test(s) && DATE_RE.test(s)) return s.slice(0, 220);
  }
  for (const s of sentences) {
    if (/\b(upcoming|coming up|next event|join us)\b/i.test(s) && EVENT_WORDS.test(s)) return s.slice(0, 220);
  }
  return "";
}

const RESERVED_SEGMENTS = new Set([
  "p", "reel", "reels", "explore", "share", "sharer", "sharer.php", "watch", "status", "hashtag", "tag",
  "events", "posts", "photos", "videos", "about", "login", "signup", "policies", "help", "privacy",
  "pages", "public", "pg", "people", "search", "i", "intent", "home", "stories", "story", "groups",
  "channel", "c", "user", "company", "school", "in", "pub", "feed", "results", "shorts", "playlist",
]);

const PLATFORM_NAMES: [RegExp, string][] = [
  [/(^|\.)(facebook|fb)\.(com|me)$/, "Facebook"],
  [/(^|\.)instagram\.com$/, "Instagram"],
  [/(^|\.)(twitter|x)\.com$/, "X"],
  [/(^|\.)tiktok\.com$/, "TikTok"],
  [/(^|\.)linkedin\.com$/, "LinkedIn"],
  [/(^|\.)(youtube\.com|youtu\.be)$/, "YouTube"],
  [/(^|\.)threads\.(net|com)$/, "Threads"],
  [/(^|\.)pinterest\./, "Pinterest"],
  [/(^|\.)nextdoor\./, "Nextdoor"],
  [/(^|\.)reddit\.com$/, "Reddit"],
  [/(^|\.)bsky\.app$/, "Bluesky"],
  [/(^|\.)meetup\.com$/, "Meetup"],
];

export type SocialAccount = { platform: string; handle: string; label: string };

/** Account name taken from the URL text alone. The page itself is never fetched. */
export function parseSocialUrl(rawUrl: string): SocialAccount | null {
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    return null;
  }
  const host = url.hostname.toLowerCase();
  if (!isSocialHost(host)) return null;
  const platform = PLATFORM_NAMES.find(([re]) => re.test(host))?.[1] ?? host.replace(/^www\./, "");
  const segments = url.pathname.split("/").map((s) => decodeURIComponent(s)).filter(Boolean);
  let handle = "";
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    const lower = seg.toLowerCase();
    if (lower === "groups" || lower === "company" || lower === "channel" || lower === "c" || lower === "user" || lower === "school") {
      if (segments[i + 1]) {
        handle = segments[i + 1];
        break;
      }
      continue;
    }
    if (seg.startsWith("@")) {
      handle = seg;
      break;
    }
    if (RESERVED_SEGMENTS.has(lower)) continue;
    if (lower === "profile.php") continue;
    handle = seg;
    break;
  }
  handle = handle.replace(/[^\p{L}\p{N}._@-]/gu, "").slice(0, 60);
  if (!handle) return null;
  const shown = handle.startsWith("@") ? handle : `@${handle}`;
  return { platform, handle: shown, label: `${platform}: ${shown}` };
}

/**
 * Government and public-sector hosts. The label boundary is `^` or a dot, so the bare domains
 * (gov.uk, nhs.uk, llyw.cymru) match as well as their sub-domains, while look-alikes such as
 * mygov.uk or notnhs.uk do not. `gov.<two letters>` covers other countries (gov.ie, gov.au).
 */
export const GOV_HOST =
  /(?:^|\.)(?:gov|gov\.[a-z]{2}|gov\.scot|gov\.wales|police\.uk|nhs\.uk|mod\.uk|parliament\.uk|llyw\.cymru|nhs\.scot)$/i;

/** True when the link text itself contains gov.uk, for example on a social media web address. */
export function linkMentionsGovUk(rawUrl: string): boolean {
  let text = rawUrl;
  try {
    text = decodeURIComponent(rawUrl);
  } catch {
    text = rawUrl;
  }
  return /(^|[^a-z0-9-])gov\.uk(?![a-z0-9-])/i.test(text);
}

export function guessCategory(url: string, title: string): "government" | "organisation" | "social" {
  if (linkMentionsGovUk(url)) return "government";
  try {
    const host = new URL(url).hostname;
    if (isSocialHost(host)) return "social";
    if (GOV_HOST.test(host)) return "government";
  } catch {
    return "organisation";
  }
  if (/\b(county council|district council|borough council|city council|town council|parish council|nhs trust|government|department for)\b/i.test(title)) {
    return "government";
  }
  return "organisation";
}
