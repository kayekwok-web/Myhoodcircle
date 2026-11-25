-- User reports against listed activities (seed + organiser-created).
-- activity_id is text so seed activities (non-uuid ids) can be reported too.

create table if not exists activity_reports (
  id uuid primary key default gen_random_uuid(),
  activity_id text not null,
  activity_slug text not null default '',
  activity_name text not null default '',
  user_id uuid references users(id) on delete set null,
  reason text not null check (
    reason in (
      'wrong_info',
      'spam',
      'inappropriate',
      'dead_link',
      'other'
    )
  ),
  details text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists activity_reports_activity_id_idx
  on activity_reports (activity_id);

create index if not exists activity_reports_created_at_idx
  on activity_reports (created_at desc);
