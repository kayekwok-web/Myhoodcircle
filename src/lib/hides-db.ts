import "server-only";
import { sql } from "@/lib/db";
import type { HideEntry, HideKind } from "@/lib/hides";

type Row = { kind: HideKind; target_id: string; label: string };

export async function listUserHides(userId: string): Promise<HideEntry[]> {
  const rows = await sql<Row>(
    `select kind, target_id, label from hides where user_id = $1 order by created_at desc`,
    [userId],
  );
  return rows.map((r) => ({
    kind: r.kind,
    targetId: r.target_id,
    label: r.label,
  }));
}

export async function countUserHides(userId: string): Promise<number> {
  const rows = await sql<{ n: string }>(
    `select count(*)::text as n from hides where user_id = $1`,
    [userId],
  );
  return Number(rows[0]?.n ?? 0);
}

export async function addHide(input: {
  userId: string;
  kind: HideKind;
  targetId: string;
  organiserId: string;
  label: string;
}): Promise<void> {
  await sql(
    `insert into hides (user_id, kind, target_id, organiser_id, label)
     values ($1, $2, $3, $4, $5)
     on conflict (user_id, kind, target_id) do nothing`,
    [input.userId, input.kind, input.targetId, input.organiserId, input.label],
  );
}

export async function removeHide(
  userId: string,
  kind: HideKind,
  targetId: string,
): Promise<void> {
  await sql(
    `delete from hides where user_id = $1 and kind = $2 and target_id = $3`,
    [userId, kind, targetId],
  );
}

/** Distinct people who hid anything from this organiser. Never returns who. */
export async function countDistinctHiders(organiserId: string): Promise<number> {
  const rows = await sql<{ n: string }>(
    `select count(distinct user_id)::text as n from hides where organiser_id = $1`,
    [organiserId],
  );
  return Number(rows[0]?.n ?? 0);
}
