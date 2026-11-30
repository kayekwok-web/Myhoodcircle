import { getOrganiserLogoByKey } from "@/lib/profile";
import { isRateLimited, routeRateKey } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * Serves stored avatar bytes with the content type validated at upload time.
 * `nosniff` plus a sandboxed, script-less CSP means the response can never run
 * as a page even if it were navigated to directly.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ key: string }> },
) {
  if (isRateLimited(routeRateKey("logo-read"), 600, 60_000)) {
    return new Response("Too many requests", { status: 429 });
  }
  const { key } = await params;
  const avatar = await getOrganiserLogoByKey(key);
  if (!avatar) return new Response("Not found", { status: 404 });
  return new Response(Buffer.from(avatar.data), {
    headers: {
      "content-type": avatar.type,
      "content-length": String(avatar.data.byteLength),
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; img-src 'self'; sandbox",
      "content-disposition": "inline; filename=\"logo\"",
      "cross-origin-resource-policy": "same-origin",
      "cache-control": "public, max-age=3600",
    },
  });
}
