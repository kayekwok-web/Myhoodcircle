import { NextResponse } from "next/server";
import { parseActivityBody, type ActivityBody } from "@/lib/activity-input";
import {
  coOrganiserBody,
  loadForEditing,
  notifyAfterEdit,
  resolvePostingProfile,
  updateCoOrganisedActivity,
  updateUserActivity,
} from "@/lib/activity-service";
import { appDb } from "@/lib/app-db";
import { requireSignedInUser } from "@/lib/auth";
import { listCoOrganisers } from "@/lib/co-organisers";
import { requireCursorEmailMatch } from "@/lib/cursor-viewer";
import { sql } from "@/lib/db";
import { countSavers } from "@/lib/saver-notifications";
import { emailRateKey, isRateLimited } from "@/lib/rate-limit";
import { activityFormFromRecord } from "@/lib/user-activities";

type Ctx = { params: Promise<{ id: string }> };

const NO_STORE = { "cache-control": "private, no-store" };

/** Edit prefill for the owner or an accepted co-organiser. */
export async function GET(request: Request, { params }: Ctx) {
  try {
    const user = await requireSignedInUser();
    const match = await requireCursorEmailMatch(request, user.email);
    if (!match.ok) {
      return NextResponse.json({ error: match.error }, { status: 403 });
    }
    const { id } = await params;
    const access = await loadForEditing(id, user.id);
    if (!access) {
      return NextResponse.json({ error: "Activity not found." }, { status: 404 });
    }
    const { record, role } = access;
    const owner = role === "owner";
    const coupons = owner
      ? await sql<{ id: string; title: string }>(
          `select id, title from user_coupons where activity_id = $1 and owner_user_id = $2 limit 1`,
          [record.row.id, user.id],
        )
      : [];
    return NextResponse.json(
      {
        id: record.row.id,
        slug: record.row.slug,
        published: record.row.published,
        cancelled: Boolean(record.row.cancelled_at),
        role,
        form: activityFormFromRecord(record),
        coupon: coupons[0] ?? null,
        savedCount: await countSavers(appDb, record.row.id),
        coOrganisers: owner ? await listCoOrganisers(appDb, record.row.id) : [],
      },
      { headers: NO_STORE },
    );
  } catch {
    return NextResponse.json({ error: "Sign in to continue." }, { status: 401 });
  }
}

/**
 * Save changes, save as draft, or publish a draft (draft: false).
 * Owners change everything. Co-organisers change content only (see applyCoOrganiserEdit).
 */
export async function PATCH(request: Request, { params }: Ctx) {
  try {
    const user = await requireSignedInUser();
    const match = await requireCursorEmailMatch(request, user.email);
    if (!match.ok) {
      return NextResponse.json({ error: match.error }, { status: 403 });
    }
    if (isRateLimited(emailRateKey("activity-edit", user.email), 20, 60_000)) {
      return NextResponse.json(
        { error: "Too many requests. Try again in a minute." },
        { status: 429 },
      );
    }
    const { id } = await params;
    const access = await loadForEditing(id, user.id);
    if (!access) {
      return NextResponse.json({ error: "Activity not found." }, { status: 404 });
    }
    const { record: existing, role } = access;

    const incoming = (await request.json()) as ActivityBody;
    const body = (role === "owner" ? incoming : coOrganiserBody(existing, incoming as never)) as ActivityBody;
    const draft = body.draft === true;
    if (draft && existing.row.published) {
      return NextResponse.json(
        { error: "A published activity can't go back to a draft." },
        { status: 400 },
      );
    }
    if (existing.row.cancelled_at && role !== "owner") {
      return NextResponse.json({ error: "This activity was cancelled." }, { status: 400 });
    }

    const parsed = parseActivityBody(body, { draft });
    if (!parsed.ok) {
      return NextResponse.json({ error: parsed.error }, { status: 400 });
    }
    const { couponId: _ignored, ...input } = parsed.value;
    void _ignored;

    if (role === "co_organiser") {
      const activity = await updateCoOrganisedActivity(existing.row.id, user.id, {
        ...parsed.value,
        organisationName: existing.row.organisation_name,
        published: existing.row.published,
      });
      if (!activity) {
        return NextResponse.json({ error: "Activity not found." }, { status: 404 });
      }
      await notifyAfterEdit({ before: existing, after: parsed.value, actor: user, activityId: activity.id, slug: activity.slug, title: activity.name });
      return NextResponse.json({ activity });
    }

    const posting = await resolvePostingProfile(
      user,
      input.organiserProfileId || existing.row.organiser_profile_id || "",
    );
    if (!posting.ok) {
      return NextResponse.json({ error: posting.error }, { status: 400 });
    }
    if (posting.profile.status === "hidden" && posting.profile.id !== existing.row.organiser_profile_id) {
      return NextResponse.json(
        { error: `Please verify ${posting.profile.organiserName} before posting as it.` },
        { status: 400 },
      );
    }

    const activity = await updateUserActivity(existing.row.id, user.id, {
      ...input,
      couponId: "",
      organiserProfileId: posting.profile.id,
      organisationName: posting.profile.organiserName,
      published: existing.row.published || !draft,
    });
    if (!activity) {
      return NextResponse.json({ error: "Activity not found." }, { status: 404 });
    }
    await notifyAfterEdit({ before: existing, after: parsed.value, actor: user, activityId: activity.id, slug: activity.slug, title: activity.name });
    return NextResponse.json({ activity });
  } catch {
    return NextResponse.json({ error: "Could not save activity." }, { status: 400 });
  }
}

/** Deleting is for the owner only; a co-organiser can cancel but never delete. */
export async function DELETE(request: Request, { params }: Ctx) {
  try {
    const user = await requireSignedInUser();
    const match = await requireCursorEmailMatch(request, user.email);
    if (!match.ok) {
      return NextResponse.json({ error: match.error }, { status: 403 });
    }
    const { id } = await params;
    const rows = await sql<{ id: string }>(
      `delete from user_activities where id::text = $1 and owner_user_id = $2 returning id`,
      [id, user.id],
    );
    if (!rows[0]) {
      return NextResponse.json({ error: "Activity not found." }, { status: 404 });
    }
    await sql(`delete from activity_likes where activity_id = $1`, [rows[0].id]);
    await sql(`delete from activity_notifications where activity_id = $1`, [rows[0].id]);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not delete activity." }, { status: 400 });
  }
}
