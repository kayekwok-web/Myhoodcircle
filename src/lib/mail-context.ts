import { readMailConfig } from "./mail-config.ts";
import type { MailContext } from "./mail-templates.ts";

export function mailContext(env: Record<string, string | undefined> = process.env): MailContext {
  const cfg = readMailConfig(env);
  return { baseUrl: cfg.publicBaseUrl, operatorName: cfg.operatorName };
}
