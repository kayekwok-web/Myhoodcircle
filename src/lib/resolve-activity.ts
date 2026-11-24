import "server-only";
import { getActivityByIdOrSlug } from "@/lib/data";
import { getUserActivityBySlugOrId } from "@/lib/user-activities";
import type { Activity } from "@/lib/types";

/** Seed data first, then organiser-created activities from the database. */
export async function resolveActivity(
  idOrSlug: string,
): Promise<Activity | undefined> {
  const seeded = getActivityByIdOrSlug(idOrSlug);
  if (seeded) return seeded;
  return getUserActivityBySlugOrId(idOrSlug);
}
