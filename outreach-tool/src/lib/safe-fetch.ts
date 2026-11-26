import http from "node:http";
import https from "node:https";
import net from "node:net";
import {
  GuardError,
  isBlockedIp,
  isSocialHost,
  resolvePublicAddresses,
  validatePublicUrl,
} from "./net-guard.ts";
import { waitForHost } from "./rate-limit.ts";

export const BOT_NAME = "MyHoodCircleBot";
export const USER_AGENT = `${BOT_NAME}/1.0 (contact-research for My Hood Circle)`;

export type FetchedPage = {
  url: string;
  status: number;
  contentType: string;
  body: string;
  truncated: boolean;
};

export type FetchOptions = {
  timeoutMs?: number;
  maxBytes?: number;
  maxRedirects?: number;
  accept?: RegExp;
  minGapMs?: number;
};

function guardedLookup(
  hostname: string,
  options: unknown,
  callback: (err: Error | null, address?: unknown, family?: number) => void,
) {
  const wantsAll = typeof options === "object" && options !== null && (options as { all?: boolean }).all === true;
  resolvePublicAddresses(hostname)
    .then((addresses) => {
      if (wantsAll) callback(null, addresses);
      else callback(null, addresses[0].address, addresses[0].family);
    })
    .catch((error: Error) => callback(error));
}

function requestOnce(url: URL, opts: Required<Omit<FetchOptions, "minGapMs">>): Promise<{
  status: number;
  headers: http.IncomingHttpHeaders;
  body: string;
  truncated: boolean;
}> {
  return new Promise((resolve, reject) => {
    const transport = url.protocol === "https:" ? https : http;
    const host = url.hostname.replace(/^\[|\]$/g, "");
    const req = transport.request(
      {
        protocol: url.protocol,
        hostname: host,
        port: url.port || undefined,
        path: `${url.pathname}${url.search}`,
        method: "GET",
        agent: false,
        lookup: net.isIP(host) ? undefined : (guardedLookup as never),
        headers: {
          "user-agent": USER_AGENT,
          accept: "text/html,application/xhtml+xml,text/plain;q=0.8",
          "accept-encoding": "identity",
          "accept-language": "en-GB,en;q=0.8",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        const contentType = String(res.headers["content-type"] ?? "");
        const isRedirect = status >= 300 && status < 400 && Boolean(res.headers.location);
        if (!isRedirect && status < 400 && !opts.accept.test(contentType)) {
          res.destroy();
          reject(new GuardError("Unsupported content type"));
          return;
        }
        if (isRedirect || status >= 400) {
          res.resume();
          resolve({ status, headers: res.headers, body: "", truncated: false });
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        let truncated = false;
        res.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > opts.maxBytes) {
            truncated = true;
            chunks.push(chunk.subarray(0, chunk.length - (size - opts.maxBytes)));
            res.destroy();
            return;
          }
          chunks.push(chunk);
        });
        const finish = () =>
          resolve({
            status,
            headers: res.headers,
            body: Buffer.concat(chunks).toString("utf8"),
            truncated,
          });
        res.on("end", finish);
        res.on("close", finish);
        res.on("error", reject);
      },
    );
    req.setTimeout(opts.timeoutMs, () => req.destroy(new GuardError("Request timed out")));
    const overall = setTimeout(() => req.destroy(new GuardError("Request timed out")), opts.timeoutMs * 2);
    req.on("close", () => clearTimeout(overall));
    req.on("error", reject);
    req.end();
  });
}

/**
 * Fetches a public web page. Refuses non-http(s) URLs, private or reserved
 * addresses (checked again at connect time and on every redirect), social
 * media hosts, oversized bodies and slow servers.
 */
export async function fetchPublicPage(rawUrl: string, options: FetchOptions = {}): Promise<FetchedPage> {
  const opts = {
    timeoutMs: options.timeoutMs ?? 8000,
    maxBytes: options.maxBytes ?? 600_000,
    maxRedirects: options.maxRedirects ?? 3,
    accept: options.accept ?? /^(text\/html|application\/xhtml\+xml)/i,
  };
  let url = validatePublicUrl(rawUrl);
  for (let hop = 0; hop <= opts.maxRedirects; hop++) {
    if (isSocialHost(url.hostname)) {
      throw new GuardError("Social media pages are never fetched");
    }
    if (!net.isIP(url.hostname.replace(/^\[|\]$/g, ""))) {
      await resolvePublicAddresses(url.hostname);
    } else if (isBlockedIp(url.hostname.replace(/^\[|\]$/g, ""))) {
      throw new GuardError("Private or reserved addresses are not allowed");
    }
    await waitForHost(url.hostname, options.minGapMs ?? 1500);
    const res = await requestOnce(url, opts);
    if (res.status >= 300 && res.status < 400 && res.headers.location) {
      url = validatePublicUrl(new URL(String(res.headers.location), url).toString());
      continue;
    }
    return {
      url: url.toString(),
      status: res.status,
      contentType: String(res.headers["content-type"] ?? ""),
      body: res.body,
      truncated: res.truncated,
    };
  }
  throw new GuardError("Too many redirects");
}
