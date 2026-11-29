export type TemplateKey = "gov" | "business" | "national_charity";

export type Template = { subject: string; body: string };

export const TEMPLATE_VARIABLES = [
  "org_name",
  "gov_domain",
  "season_line",
  "sender_name",
  "legal_name",
  "postal_address",
] as const;

export type TemplateVariable = (typeof TEMPLATE_VARIABLES)[number];
export type TemplateVars = Record<TemplateVariable, string>;

const SIGN_OFF = `Best wishes,
{{sender_name}}
My Hood Circle
https://myhoodcircle.com

{{legal_name}}
{{postal_address}}`;

export const templates: Record<TemplateKey, Template> = {
  gov: {
    subject: "Free listing events for {{org_name}} on My Hood Circle",
    body: `Hi events team at {{org_name}},

{{season_line}} My Hood Circle is a new local activity platform. We're launching with public-sector events first, so when residents open the site, yours will already be there.

Listing your events is free for public-sector organisations, permanently. Residents see events near them first, and can search by combined needs, for example a child with SEN plus a wheelchair-using grandparent.

How it works:

1. Register with a personal email address. Anyone is welcome to post events as well.
2. Then add your organisation using your government work email. Your domain (@{{gov_domain}}) shows after your organisation name, meaning your email is verified.
3. As a government body, you'll hear about new features first, giving you more time to prepare.

Get started: https://myhoodcircle.com

${SIGN_OFF}`,
  },
  business: {
    subject: "Show {{org_name}}'s events on My Hood Circle",
    body: `Hi {{org_name}} team,

{{season_line}} My Hood Circle is a new local activity platform where residents find what's on near them, including events with accessibility and family details.

How it works:

1. Register with a personal email address.
2. Add {{org_name}} as an organiser using your work email address. You can choose whether the domain (@{{gov_domain}}) shows next to your name.
3. Post your events, add named map points such as entrances and parking, and set repeating events once.

Get started: https://myhoodcircle.com

${SIGN_OFF}`,
  },
  national_charity: {
    subject: "Help local people find {{org_name}} activities on My Hood Circle",
    body: `Hi {{org_name}} team,

{{season_line}} My Hood Circle is a new local activity platform. Local branches and groups can list their own activities so residents find them near home.

How it works:

1. Each person registers with a personal email address.
2. They add their branch or group as an organiser with their work email address (@{{gov_domain}}).
3. They post activities with accessibility and family details and named map points.

Get started: https://myhoodcircle.com

${SIGN_OFF}`,
  },
};

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const PLACEHOLDER = /\{\{\s*([a-z_]+)\s*\}\}/g;

/**
 * Fills {{name}} placeholders. Throws if a placeholder is not a known
 * variable or its value is missing or blank, so a broken email never goes out.
 */
export function render(
  template: string,
  vars: Partial<Record<string, string>>,
  transform: (value: string) => string = (value) => value,
): string {
  return template.replace(PLACEHOLDER, (_match, name: string) => {
    const value = vars[name];
    if (value === undefined || value.trim() === "") {
      throw new Error(`Missing template variable: ${name}`);
    }
    return transform(value);
  });
}

export function htmlFromText(escapedText: string): string {
  const paragraphs = escapedText
    .trim()
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, "<br>")}</p>`);
  return `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#14383A">${paragraphs.join("")}</div>`;
}

export type RenderedEmail = { subject: string; text: string; html: string };

export function renderEmail(
  key: TemplateKey,
  vars: Partial<Record<string, string>>,
  unsubscribeUrl?: string,
): RenderedEmail {
  const template = templates[key];
  const subject = render(template.subject, vars);
  const text = render(template.body, vars);
  const html = render(escapeHtml(template.body), vars, escapeHtml);
  if (!unsubscribeUrl) return { subject, text, html: htmlFromText(html) };
  const textFooter = `\n\nUnsubscribe: ${unsubscribeUrl}`;
  const htmlFooter = `\n\n<a href="${escapeHtml(unsubscribeUrl)}">Unsubscribe</a>`;
  return {
    subject,
    text: text + textFooter,
    html: htmlFromText(html + htmlFooter),
  };
}
