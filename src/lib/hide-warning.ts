import "server-only";
import { getSessionUser } from "@/lib/auth";
import { HIDE_WARNING_THRESHOLD } from "@/lib/hide-config";
import { countDistinctHiders } from "@/lib/hides-db";
import { publicOrganisationId } from "@/lib/user-activities";

/**
 * Distinct-hider count for the signed-in viewer's own organiser id, or null
 * when they're signed out or under the threshold. Only the owner ever sees it.
 */
export async function ownHideWarningCount(
  onlyForOrganiserId?: string,
): Promise<number | null> {
  try {
    const user = await getSessionUser();
    if (!user) return null;
    const organiserId = publicOrganisationId(user.id);
    if (onlyForOrganiserId && onlyForOrganiserId !== organiserId) return null;
    const count = await countDistinctHiders(organiserId);
    return count >= HIDE_WARNING_THRESHOLD ? count : null;
  } catch {
    return null;
  }
}
