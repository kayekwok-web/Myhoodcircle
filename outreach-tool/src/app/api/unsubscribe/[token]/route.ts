import { recordOptOut } from "@/lib/suppression";
import { getTokenSecret, verifyToken } from "@/lib/tokens";

export const dynamic = "force-dynamic";

const noStore = { "cache-control": "private, no-store" };

/** RFC 8058 one-click unsubscribe: mail apps POST here with List-Unsubscribe=One-Click. */
export async function POST(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const payload = verifyToken(token, await getTokenSecret());
  if (!payload) return new Response("Invalid unsubscribe link", { status: 400, headers: noStore });
  if (!payload.t) await recordOptOut(payload.e);
  return new Response("Unsubscribed", { status: 200, headers: noStore });
}

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return new Response(null, {
    status: 303,
    headers: { location: `/unsubscribe/${encodeURIComponent(token)}`, ...noStore },
  });
}
