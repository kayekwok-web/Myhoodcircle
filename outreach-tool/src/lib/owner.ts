import { OWNER_EMAIL } from "./constants.ts";

export type IdentityLike = {
  verified: boolean;
  kind?: string;
  email?: string;
  emailVerified?: boolean;
  name?: string;
  sub?: string;
  simulated?: boolean;
};

/**
 * Only the owner's verified Cursor identity passes. A simulated viewer is
 * accepted only on a local development server, never in production.
 */
export function isOwnerIdentity(identity: IdentityLike, nodeEnv = process.env.NODE_ENV): boolean {
  if (!identity.verified) return false;
  if (identity.kind !== "person") return false;
  if (identity.simulated) return nodeEnv !== "production";
  return identity.emailVerified === true && (identity.email ?? "").trim().toLowerCase() === OWNER_EMAIL;
}

