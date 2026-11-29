import { TEMPLATE_VARIABLES, type TemplateVars } from "./email-templates.ts";
import { emailDomain, type RecipientRow } from "./recipients.ts";

export const MAX_PER_RUN = 20;
export const DRY_RUN_PREVIEW_COUNT = 5;

export type SenderConfig = {
  from: string;
  replyTo: string;
  unsubscribeMailto: string;
  publicBaseUrl: string;
  unsubscribeSecret: string;
  delayMs: number;
  vars: Omit<TemplateVars, "org_name" | "gov_domain">;
};

const REQUIRED = [
  "OUTREACH_FROM",
  "OUTREACH_REPLY_TO",
  "OUTREACH_SEASON_LINE",
  "OUTREACH_SENDER_NAME",
  "OUTREACH_LEGAL_NAME",
  "OUTREACH_POSTAL_ADDRESS",
  "OUTREACH_PUBLIC_BASE_URL",
  "OUTREACH_UNSUBSCRIBE_SECRET",
] as const;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): SenderConfig {
  const missing = REQUIRED.filter((name) => (env[name] ?? "").trim() === "");
  if (missing.length > 0) {
    throw new Error(`Set these environment variables: ${missing.join(", ")}`);
  }
  const get = (name: (typeof REQUIRED)[number]) => (env[name] ?? "").trim();
  const delay = Number(env.OUTREACH_DELAY_MS ?? 4000);
  if (!Number.isFinite(delay) || delay < 0) {
    throw new Error("OUTREACH_DELAY_MS must be a number of milliseconds.");
  }
  const from = get("OUTREACH_FROM");
  const fromAddress = /<([^>]+)>/.exec(from)?.[1] ?? from;
  return {
    from,
    replyTo: get("OUTREACH_REPLY_TO"),
    unsubscribeMailto: (env.OUTREACH_UNSUBSCRIBE_MAILTO ?? fromAddress).trim(),
    publicBaseUrl: get("OUTREACH_PUBLIC_BASE_URL").replace(/\/+$/, ""),
    unsubscribeSecret: get("OUTREACH_UNSUBSCRIBE_SECRET"),
    delayMs: delay,
    vars: {
      season_line: get("OUTREACH_SEASON_LINE"),
      sender_name: get("OUTREACH_SENDER_NAME"),
      legal_name: get("OUTREACH_LEGAL_NAME"),
      postal_address: get("OUTREACH_POSTAL_ADDRESS"),
    },
  };
}

export function varsFor(
  recipient: Pick<RecipientRow, "org_name" | "email">,
  config: SenderConfig,
): TemplateVars {
  const vars: TemplateVars = {
    ...config.vars,
    org_name: recipient.org_name,
    gov_domain: emailDomain(recipient.email),
  };
  for (const name of TEMPLATE_VARIABLES) {
    if (vars[name].trim() === "") throw new Error(`Missing template variable: ${name}`);
  }
  return vars;
}
