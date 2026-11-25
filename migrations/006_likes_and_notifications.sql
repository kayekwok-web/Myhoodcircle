-- Like = subscribe. Organiser edits notify likers in-app only.
-- Also add editable fields used in change detection.

alter table user_activities
  add column if not exists description text not null default '',
  add column if not exists price_text text not null default '',
  add column if not exists source_url text not null default '';

create table if not exists activity_likes (
  user_id uuid not null references users(id) on delete cascade,
  activity_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, activity_id)
);

create index if not exists activity_likes_activity_id_idx
  on activity_likes (activity_id);

create table if not exists activity_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  activity_id text not null,
  activity_slug text not null default '',
  activity_name text not null default '',
  summary text not null,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists activity_notifications_user_unread_idx
  on activity_notifications (user_id, created_at desc)
  where read_at is null;

create index if not exists activity_notifications_user_idx
  on activity_notifications (user_id, created_at desc);
