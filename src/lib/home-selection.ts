import type { Activity } from "@/lib/types";

type RankedActivity = Activity & { distanceMiles?: number };

/**
 * Simple Phase 1 home curation: prefer substantial / diverse nearby results
 * rather than three near-identical trail-style cards.
 */
export function selectHomeActivities<T extends RankedActivity>(
  ranked: T[],
  limit = 3,
): T[] {
  if (ranked.length <= limit) return ranked;

  const picked: T[] = [];
  const usedOrgs = new Set<string>();
  const usedCategories = new Set<string>();
  const usedNameRoots = new Set<string>();

  const score = (a: T) => {
    let s = 0;
    s += Math.min(a.places.length, 6);
    s += Math.min(a.keywords.length, 4);
    s += a.links.length > 0 ? 2 : 0;
    if ((a.distanceMiles ?? 99) < 2) s += 3;
    else if ((a.distanceMiles ?? 99) < 8) s += 1;
    return s;
  };

  const nameRoot = (name: string) =>
    name
      .toLowerCase()
      .replace(/\b(tree|trail|point|park)\b/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 18);

  const ordered = [...ranked].sort((a, b) => score(b) - score(a));

  for (const activity of ordered) {
    if (picked.length >= limit) break;
    const root = nameRoot(activity.name);
    const cat = activity.categoryIds[0] ?? "none";
    const similarName = root.length > 4 && usedNameRoots.has(root);
    const sameOrg = usedOrgs.has(activity.organisationId);
    const sameCat = usedCategories.has(cat);

    if (picked.length > 0 && similarName && sameOrg) continue;
    if (picked.length >= 2 && sameOrg && sameCat) continue;

    picked.push(activity);
    usedOrgs.add(activity.organisationId);
    usedCategories.add(cat);
    if (root) usedNameRoots.add(root);
  }

  // Fill remaining slots by original proximity/rank order if diversity skipped too many
  if (picked.length < limit) {
    for (const activity of ranked) {
      if (picked.length >= limit) break;
      if (!picked.some((p) => p.id === activity.id)) picked.push(activity);
    }
  }

  return picked;
}
