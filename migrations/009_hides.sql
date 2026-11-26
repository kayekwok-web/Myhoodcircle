-- Per-user hides. organiser_id lets us count distinct hiders per organiser
-- without ever exposing who hid.

create table if not exists hides (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  kind text not null check (kind in ('activity', 'coupon', 'activity_org', 'coupon_org')),
  target_id text not null,
  organiser_id text not null,
  label text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, kind, target_id)
);

create index if not exists hides_organiser_idx on hides (organiser_id);
