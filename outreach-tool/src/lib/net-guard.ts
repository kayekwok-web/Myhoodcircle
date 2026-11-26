import dns from "node:dns";
import net from "node:net";

export class GuardError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GuardError";
  }
}

const ALLOWED_PORTS = new Set(["", "80", "443"]);
const BLOCKED_SUFFIXES = [
  ".localhost",
  ".local",
  ".internal",
  ".lan",
  ".home",
  ".corp",
  ".intranet",
  ".home.arpa",
];

export const SOCIAL_DOMAINS = [
  "facebook.com",
  "fb.com",
  "fb.me",
  "instagram.com",
  "twitter.com",
  "x.com",
  "t.co",
  "tiktok.com",
  "linkedin.com",
  "youtube.com",
  "youtu.be",
  "threads.net",
  "threads.com",
  "pinterest.com",
  "pinterest.co.uk",
  "snapchat.com",
  "reddit.com",
  "nextdoor.com",
  "nextdoor.co.uk",
  "whatsapp.com",
  "telegram.me",
  "t.me",
  "bsky.app",
  "mastodon.social",
  "tumblr.com",
  "meetup.com",
];

export function isSocialHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return SOCIAL_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
}

function parseIpv4(ip: string): number[] | null {
  const parts = ip.split(".");
  if (parts.length !== 4) return null;
  const out: number[] = [];
  for (const p of parts) {
    if (!/^\d{1,3}$/.test(p)) return null;
    const n = Number(p);
    if (n > 255) return null;
    out.push(n);
  }
  return out;
}

function isBlockedIpv4(o: number[]): boolean {
  const [a, b, c] = o;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 100 && b >= 64 && b <= 127) return true;
  if (a === 169 && b === 254) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 0 && (c === 0 || c === 2)) return true;
  if (a === 192 && b === 88 && c === 99) return true;
  if (a === 192 && b === 168) return true;
  if (a === 198 && (b === 18 || b === 19)) return true;
  if (a === 198 && b === 51 && c === 100) return true;
  if (a === 203 && b === 0 && c === 113) return true;
  if (a >= 224) return true;
  return false;
}

function parseIpv6(ip: string): number[] | null {
  if (ip.includes("%")) return null;
  let text = ip.toLowerCase();
  let tail: number[] = [];
  const lastColon = text.lastIndexOf(":");
  const maybeV4 = text.slice(lastColon + 1);
  if (maybeV4.includes(".")) {
    const v4 = parseIpv4(maybeV4);
    if (!v4) return null;
    tail = [(v4[0] << 8) | v4[1], (v4[2] << 8) | v4[3]];
    text = text.slice(0, lastColon + 1) + "0:0";
  }
  const halves = text.split("::");
  if (halves.length > 2) return null;
  const toGroups = (s: string) => (s === "" ? [] : s.split(":"));
  const head = toGroups(halves[0]);
  const rest = halves.length === 2 ? toGroups(halves[1]) : [];
  const total = head.length + rest.length;
  if (halves.length === 1 && total !== 8) return null;
  if (halves.length === 2 && total > 7) return null;
  const groups = [
    ...head,
    ...Array(halves.length === 2 ? 8 - total : 0).fill("0"),
    ...rest,
  ];
  if (groups.length !== 8) return null;
  const nums = groups.map((g) => (/^[0-9a-f]{1,4}$/.test(g) ? Number.parseInt(g, 16) : NaN));
  if (nums.some(Number.isNaN)) return null;
  if (tail.length === 2) {
    nums[6] = tail[0];
    nums[7] = tail[1];
  }
  return nums;
}

function embeddedV4(g: number[], from: number): number[] {
  return [g[from] >> 8, g[from] & 255, g[from + 1] >> 8, g[from + 1] & 255];
}

/** True when the address is not a normal public internet address. Unparseable input counts as blocked. */
export function isBlockedIp(ip: string): boolean {
  const v4 = parseIpv4(ip);
  if (v4) return isBlockedIpv4(v4);
  const g = parseIpv6(ip);
  if (!g) return true;
  const allZeroPrefix = g.slice(0, 5).every((n) => n === 0);
  if (allZeroPrefix && (g[5] === 0xffff || g[5] === 0)) {
    return isBlockedIpv4(embeddedV4(g, 6));
  }
  if ((g[0] & 0xe000) !== 0x2000) return true;
  if (g[0] === 0x2001 && g[1] === 0x0db8) return true;
  if (g[0] === 0x2001 && g[1] === 0) return true;
  if (g[0] === 0x2002) return isBlockedIpv4(embeddedV4(g, 1));
  return false;
}

/** Checks scheme, credentials, port and obviously internal host names. Does not resolve DNS. */
export function validatePublicUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new GuardError("Not a valid URL");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new GuardError("Only http and https URLs are allowed");
  }
  if (url.username || url.password) {
    throw new GuardError("URLs with credentials are not allowed");
  }
  if (!ALLOWED_PORTS.has(url.port)) {
    throw new GuardError("Only the standard web ports are allowed");
  }
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!host) throw new GuardError("URL has no host");
  if (net.isIP(host)) {
    if (isBlockedIp(host)) throw new GuardError("Private or reserved addresses are not allowed");
    return url;
  }
  if (host === "localhost" || BLOCKED_SUFFIXES.some((s) => host.endsWith(s))) {
    throw new GuardError("Internal host names are not allowed");
  }
  if (!host.includes(".")) throw new GuardError("Host name must be a public domain");
  return url;
}

export type LookupAll = (hostname: string) => Promise<{ address: string; family: number }[]>;

const defaultLookup: LookupAll = (hostname) =>
  dns.promises.lookup(hostname, { all: true, verbatim: true });

/** Resolves a host and refuses it when ANY address is private or reserved. */
export async function resolvePublicAddresses(
  hostname: string,
  lookup: LookupAll = defaultLookup,
): Promise<{ address: string; family: number }[]> {
  const host = hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host)) {
    if (isBlockedIp(host)) throw new GuardError("Private or reserved addresses are not allowed");
    return [{ address: host, family: net.isIP(host) }];
  }
  let addresses: { address: string; family: number }[];
  try {
    addresses = await lookup(host);
  } catch {
    throw new GuardError("Host could not be resolved");
  }
  if (addresses.length === 0) throw new GuardError("Host could not be resolved");
  if (addresses.some((a) => isBlockedIp(a.address))) {
    throw new GuardError("Host resolves to a private or reserved address");
  }
  return addresses;
}
