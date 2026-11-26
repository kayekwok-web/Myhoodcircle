import { headers } from "next/headers";
import { getIdentity } from "../../cursor/identity.js";
import { isOwnerIdentity, type IdentityLike } from "./owner.ts";

export type Viewer = { email: string; name: string; sub: string };

export type ViewerResult =
  | { ok: true; viewer: Viewer }
  | { ok: false; reason: "signed-out" | "not-owner" };

export async function currentViewer(): Promise<ViewerResult> {
  const identity = (await getIdentity(await headers())) as IdentityLike;
  if (!identity.verified) return { ok: false, reason: "signed-out" };
  if (!isOwnerIdentity(identity)) return { ok: false, reason: "not-owner" };
  return {
    ok: true,
    viewer: {
      email: (identity.email ?? "").trim().toLowerCase(),
      name: identity.name ?? "",
      sub: identity.sub ?? "",
    },
  };
}
