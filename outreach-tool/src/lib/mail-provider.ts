import { SIGNATURE_LOGO_URL } from "./constants.ts";
import type { PreparedEmail } from "./email-format.ts";
import { SIGNATURE_LOGO_BASE64 } from "./signature-logo.ts";

const LOGO_CONTENT_ID = "mhc-logo";

/** Embeds the signature logo in the message itself, so it shows even when the public logo URL is unreachable. */
export function withInlineLogo(html: string): {
  html: string;
  attachments: { filename: string; content: string; content_id: string; content_type: string }[];
} {
  if (!html.includes(SIGNATURE_LOGO_URL)) return { html, attachments: [] };
  return {
    html: html.split(SIGNATURE_LOGO_URL).join(`cid:${LOGO_CONTENT_ID}`),
    attachments: [
      { filename: "logo.png", content: SIGNATURE_LOGO_BASE64, content_id: LOGO_CONTENT_ID, content_type: "image/png" },
    ],
  };
}

export interface MailProvider {
  name: string;
  send(email: PreparedEmail, from: string): Promise<{ id: string }>;
}

export type MailMode = "dry-run" | "live";

export type MailConfig = {
  mode: MailMode;
  from: string;
  provider: MailProvider | null;
  publicBaseUrl: string | null;
  liveBlockedReason: string | null;
};

export function resendProvider(apiKey: string): MailProvider {
  return {
    name: "resend",
    async send(email, from) {
      const inline = withInlineLogo(email.html);
      const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({
          from,
          to: [email.to],
          subject: email.subject,
          html: inline.html,
          text: email.text,
          headers: email.headers,
          ...(inline.attachments.length ? { attachments: inline.attachments } : {}),
        }),
        signal: AbortSignal.timeout(15_000),
        cache: "no-store",
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { message?: unknown; name?: unknown };
        const reason = typeof err.message === "string" ? `: ${err.message}` : "";
        throw new Error(`Email provider returned HTTP ${res.status}${reason}`);
      }
      const data = (await res.json().catch(() => ({}))) as { id?: unknown };
      return { id: typeof data.id === "string" ? data.id : "" };
    },
  };
}

function cleanBaseUrl(raw: string | undefined): string | null {
  if (!raw?.trim()) return null;
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    return url.origin;
  } catch {
    return null;
  }
}

/**
 * Dry-run unless the email key AND a from address are set. Live also needs a
 * public base URL, because the unsubscribe page must open for recipients.
 */
export function getMailConfig(env: NodeJS.ProcessEnv = process.env): MailConfig {
  const key = env.OUTREACH_EMAIL_API_KEY?.trim();
  const from = env.OUTREACH_FROM_ADDRESS?.trim() ?? "";
  const publicBaseUrl = cleanBaseUrl(env.OUTREACH_PUBLIC_BASE_URL);
  if (!key || !from) {
    return { mode: "dry-run", from, provider: null, publicBaseUrl, liveBlockedReason: null };
  }
  if (!publicBaseUrl) {
    return {
      mode: "dry-run",
      from,
      provider: null,
      publicBaseUrl,
      liveBlockedReason:
        "Email keys are set, but OUTREACH_PUBLIC_BASE_URL is not. Live sending stays off until recipients have a public address for the unsubscribe page.",
    };
  }
  return { mode: "live", from, provider: resendProvider(key), publicBaseUrl, liveBlockedReason: null };
}
