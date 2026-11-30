import "server-only";
import { significantChanges, describeChanges, type ChangeSnapshot } from "@/lib/activity-changes";
import type { ParsedActivity } from "@/lib/activity-input";
import { activityFormToBody, applyCoOrganiserEdit, type ActivityRequestBody } from "@/lib/activity-form";
import { appDb } from "@/lib/app-db";
import type { SessionUser } from "@/lib/auth";
import { activityRole, type ActivityRole } from "@/lib/co-organisers";
import { mailContext } from "@/lib/mail-context";
import { ensureMyselfProfile, getOwnProfile } from "@/lib/organiser-profiles";
import type { OrganiserProfile } from "@/lib/organiser-types";
import { notifySavers } from "@/lib/saver-notifications";
import {
  activityFormFromRecord,
  cancelActivityRecord,
  getCoOrganisedActivityRecord,
  getOwnActivityRecord,
  updateCoOrganisedActivity,
  updateUserActivity,
  type OwnActivityRecord,
} from "@/lib/user-activities";

export async function resolvePostingProfile(
  user: SessionUser,
  profileId: string,
): Promise<{ ok: true; profile: OrganiserProfile } | { ok: false; error: string }> {
  if (!profileId) return { ok: true, profile: await ensureMyselfProfile(appDb, user) };
  const profile = await getOwnProfile(appDb, user.id, profileId);
  if (!profile) return { ok: false, error: "Choose one of your organiser profiles." };
  return { ok: true, profile };
}

export function snapshotFromRecord(record: OwnActivityRecord): ChangeSnapshot {
  const form = activityFormFromRecord(record);
  return {
    startsAt: form.startsAt || null,
    endsAt: form.endsAt || null,
    allDay: form.allDay,
    recurrence: record.row.recurrence ?? null,
    recurrenceEndsOn: record.row.recurrence_ends_on ?? null,
    recurrenceCount: record.row.recurrence_count ?? null,
    recurrenceSkip: record.row.recurrence_skip ?? [],
    occurrenceChanges: form.occurrenceChanges,
    locationLabel: form.locationLabel,
    pins: form.pins.map((p) => ({ label: p.label, lat: p.lat, lng: p.lng, type: p.type })),
  };
}

export function snapshotFromParsed(p: ParsedActivity): ChangeSnapshot {
  return {
    startsAt: p.startsAt,
    endsAt: p.endsAt,
    allDay: p.allDay,
    recurrence: p.recurrence,
    recurrenceEndsOn: p.recurrenceEndsOn,
    recurrenceCount: p.recurrenceCount,
    recurrenceSkip: p.recurrenceSkip,
    occurrenceChanges: p.occurrenceChanges,
    locationLabel: p.locationLabel,
    pins: p.pins.map((x) => ({ label: x.label, lat: x.lat, lng: x.lng, type: x.type })),
  };
}

export async function roleFor(activityId: string, userId: string): Promise<ActivityRole | null> {
  return activityRole(appDb, activityId, userId);
}

/** Record plus the caller's role, or undefined when they have no access. */
export async function loadForEditing(
  idOrSlug: string,
  userId: string,
): Promise<{ record: OwnActivityRecord; role: ActivityRole } | undefined> {
  const own = await getOwnActivityRecord(idOrSlug, userId);
  if (own) return { record: own, role: "owner" };
  const co = await getCoOrganisedActivityRecord(idOrSlug, userId);
  if (co) return { record: co, role: "co_organiser" };
  return undefined;
}

export function coOrganiserBody(existing: OwnActivityRecord, incoming: Partial<ActivityRequestBody>): ActivityRequestBody {
  const base = activityFormToBody(activityFormFromRecord(existing), {
    draft: !existing.row.published,
    includeCoupon: false,
  });
  return applyCoOrganiserEdit(base, incoming);
}

/** After a successful edit: tell savers when time or place changed and the editor asked for it. */
export async function notifyAfterEdit(input: {
  before: OwnActivityRecord;
  after: ParsedActivity;
  actor: SessionUser;
  activityId: string;
  slug: string;
  title: string;
}): Promise<void> {
  if (!input.before.row.published || !input.after.notifySavers) return;
  const kinds = significantChanges(snapshotFromRecord(input.before), snapshotFromParsed(input.after));
  if (kinds.length === 0) return;
  await notifySavers(appDb, {
    activityId: input.activityId,
    slug: input.slug,
    title: input.title,
    cancelled: false,
    changes: describeChanges(kinds),
    actorUserId: input.actor.id,
    ctx: mailContext(),
  });
}

export async function cancelAndNotify(
  activityId: string,
  actor: SessionUser,
): Promise<{ ok: true; notified: number } | { ok: false; error: string }> {
  const row = await cancelActivityRecord(activityId);
  if (!row) return { ok: false, error: "Only a published activity that is still on can be cancelled." };
  const result = await notifySavers(appDb, {
    activityId: row.id,
    slug: row.slug,
    title: row.name,
    cancelled: true,
    changes: [],
    actorUserId: actor.id,
    ctx: mailContext(),
  });
  return { ok: true, notified: result.notified };
}

export { updateCoOrganisedActivity, updateUserActivity };
