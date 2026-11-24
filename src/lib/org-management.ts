import { timingSafeEqual } from "node:crypto";
import { organisations } from "@/lib/data";
import type { Organisation } from "@/lib/types";

/**
 * Management link tokens are NEVER shipped in the client bundle.
 * Set per-organisation secrets via environment variables when needed:
 *   MHC_MGMT_TOKEN_CROMER
 *   MHC_MGMT_TOKEN_GREENING
 *   MHC_MGMT_TOKEN_ARTS
 *   MHC_MGMT_TOKEN_FOOTBALL
 *
 * If unset (public demo), /manage/[token] always 404s.
 */
const TOKEN_ENV_BY_ORG_ID: Record<string, string> = {
  "org-cromer": "MHC_MGMT_TOKEN_CROMER",
  "org-greening": "MHC_MGMT_TOKEN_GREENING",
  "org-artclub": "MHC_MGMT_TOKEN_ARTS",
  "org-football": "MHC_MGMT_TOKEN_FOOTBALL",
};

function tokensEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  try {
    return timingSafeEqual(left, right);
  } catch {
    return false;
  }
}

export function organisationForManagementToken(
  token: string,
): Organisation | undefined {
  const trimmed = token.trim();
  if (!trimmed) return undefined;

  for (const org of organisations) {
    const envName = TOKEN_ENV_BY_ORG_ID[org.id];
    if (!envName) continue;
    const expected = process.env[envName]?.trim();
    if (expected && tokensEqual(expected, trimmed)) return org;
  }
  return undefined;
}
