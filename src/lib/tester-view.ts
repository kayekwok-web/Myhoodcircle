import "server-only";
import { headers } from "next/headers";
import { isAuthorisedTester } from "@/lib/cursor-viewer";

/** True only for an authorised internal tester (see tester-secret.ts). */
export async function currentViewerIsTester(): Promise<boolean> {
  try {
    return await isAuthorisedTester({ headers: await headers() });
  } catch {
    return false;
  }
}
