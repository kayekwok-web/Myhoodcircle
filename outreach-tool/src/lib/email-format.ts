import {
  FOOTER_COLOUR,
  FOOTER_FONT_SIZE_PX,
  FOOTER_IDENTITY_LINE,
  FOOTER_WEBSITE_URL,
  SENDER_NAME,
  type CampaignKey,
  type Category,
} from "./constants.ts";
import { assertCampaignContent, RuleError, usesPlaceholder } from "./campaign-rules.ts";
import { withAlwaysShownGovernmentLine } from "./templates.ts";
import { emailDomain, govDomainBlocker } from "./email-domain.ts";

export type PreparedEmail = {
  readonly __prepared: true;
  readonly campaign: CampaignKey;
  readonly category: Category;
  readonly to: string;
  readonly subject: string;
  readonly html: string;
  readonly text: string;
  readonly headers: Record<string, string>;
  readonly unsubscribeUrl: string;
};

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function oneLine(s: string): string {
  return s.replace(/[\r\n\u2028\u2029]+/g, " ").trim();
}

export type PlaceholderValues = { name: string; org_name: string; sender_name: string; gov_domain?: string };

export function fillPlaceholders(text: string, values: PlaceholderValues): string {
  return text.replace(/\{\{\s*([a-z_]+)\s*\}\}/gi, (whole, key: string) => {
    const value = (values as Record<string, string | undefined>)[key.toLowerCase()];
    return value === undefined ? whole : value;
  });
}

function linkify(escaped: string): string {
  return escaped.replace(/\bhttps?:\/\/[^\s<]+/g, (url) => {
    const trimmed = url.replace(/[.,;:!?)]+$/, "");
    const tail = url.slice(trimmed.length);
    return `<a href="${trimmed}" style="color:#0f766e">${trimmed}</a>${tail}`;
  });
}

export function bodyToHtml(body: string): string {
  return body
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(
      (p) =>
        `<p style="margin:0 0 16px;line-height:1.55">${linkify(escapeHtml(p)).replace(/\n/g, "<br>")}</p>`,
    )
    .join("\n");
}

/** Added after the saved body and before the footer, in the same style as the body. */
export const CLOSING_LINE = "If you're not interested, just ignore this email — we won't contact you again.";

const footerStyle = `margin:0;font-size:${FOOTER_FONT_SIZE_PX}px;line-height:1.5;color:${FOOTER_COLOUR}`;
const footerLinkStyle = `color:${FOOTER_COLOUR};font-size:${FOOTER_FONT_SIZE_PX}px;line-height:1.5;text-decoration:underline`;

export function footerHtml(unsubscribeUrl: string): string {
  return [
    `<div class="mhc-footer" style="margin-top:32px;padding-top:12px;border-top:1px solid #e5e7eb;font-size:${FOOTER_FONT_SIZE_PX}px;line-height:1.5;color:${FOOTER_COLOUR}">`,
    `<p style="${footerStyle}">${escapeHtml(FOOTER_IDENTITY_LINE)}</p>`,
    `<p style="${footerStyle};margin-top:6px"><a href="${escapeHtml(FOOTER_WEBSITE_URL)}" style="${footerLinkStyle}">${escapeHtml(FOOTER_WEBSITE_URL)}</a></p>`,
    `<p style="${footerStyle};margin-top:6px"><a href="${escapeHtml(unsubscribeUrl)}" style="${footerLinkStyle}">Unsubscribe</a></p>`,
    `</div>`,
  ].join("\n");
}

export function footerText(unsubscribeUrl: string): string {
  return `\n\n--\n${FOOTER_IDENTITY_LINE}\n${FOOTER_WEBSITE_URL}\nUnsubscribe: ${unsubscribeUrl}\n`;
}

/**
 * The only place an outgoing message is built. The identity footer and the
 * unsubscribe link are appended here, to the HTML and the plain text, for
 * every campaign and category, whatever the saved body contains.
 */
export function composeEmail(input: {
  campaign: CampaignKey;
  category: Category;
  subject: string;
  body: string;
  to: string;
  name: string;
  /** Address whose domain fills {{gov_domain}} when the email is only a preview or test. Defaults to `to`. */
  domainEmail?: string;
  unsubscribeUrl: string;
  oneClickUrl: string;
}): PreparedEmail {
  if (input.category === "social") {
    throw new RuleError("Social media individuals are never emailed (UK law).");
  }
  assertCampaignContent(input.category, input.subject, input.body);
  if (!/^https?:\/\//.test(input.unsubscribeUrl) || !/^https?:\/\//.test(input.oneClickUrl)) {
    throw new RuleError("A real unsubscribe link is required on every email.");
  }
  const name = oneLine(input.name) || "your organisation";
  const values: PlaceholderValues = { name, org_name: name, sender_name: SENDER_NAME };
  if (usesPlaceholder(`${input.subject}\n${input.body}`, "gov_domain")) {
    const source = input.domainEmail ?? input.to;
    const blocked = govDomainBlocker(source);
    if (blocked) throw new RuleError(blocked);
    values.gov_domain = emailDomain(source) ?? "";
  }
  const subject = oneLine(fillPlaceholders(input.subject, values));
  const filled = withAlwaysShownGovernmentLine(
    input.category,
    fillPlaceholders(input.body, values).replace(/\r\n/g, "\n").trim(),
  );
  const bodyText = filled.includes(CLOSING_LINE) ? filled : `${filled}\n\n${CLOSING_LINE}`.trim();
  const bodyHtml = bodyToHtml(bodyText);
  const html = [
    `<!doctype html><html lang="en-GB"><body style="margin:0;padding:24px;background:#ffffff;font-family:Arial,Helvetica,sans-serif;font-size:15px;color:#111827">`,
    `<div style="max-width:560px">`,
    bodyHtml,
    footerHtml(input.unsubscribeUrl),
    `</div></body></html>`,
  ].join("\n");
  const text = `${bodyText}${footerText(input.unsubscribeUrl)}`;
  return {
    __prepared: true,
    campaign: input.campaign,
    category: input.category,
    to: input.to,
    subject,
    html,
    text,
    unsubscribeUrl: input.unsubscribeUrl,
    headers: {
      "List-Unsubscribe": `<${input.oneClickUrl}>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
}

export function hasRequiredFooter(email: PreparedEmail): boolean {
  return (
    email.html.includes(FOOTER_IDENTITY_LINE) &&
    email.text.includes(FOOTER_IDENTITY_LINE) &&
    email.html.includes(email.unsubscribeUrl.replace(/&/g, "&amp;")) &&
    email.text.includes(email.unsubscribeUrl) &&
    email.text.trimEnd().endsWith(email.unsubscribeUrl) &&
    "List-Unsubscribe" in email.headers &&
    "List-Unsubscribe-Post" in email.headers
  );
}
