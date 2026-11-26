const nextSlot = new Map<string, number>();

export const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Spaces requests to one host at least `minGapMs` apart (per server process). */
export async function waitForHost(host: string, minGapMs = 1500): Promise<void> {
  const now = Date.now();
  const slot = Math.max(now, nextSlot.get(host) ?? 0);
  nextSlot.set(host, slot + minGapMs);
  if (slot > now) await sleep(slot - now);
}
