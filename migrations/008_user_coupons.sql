-- Organiser-posted coupons. activity_id links a coupon to at most one activity
-- (seed activity id or user_activities.id); the unique index makes it 1:1.

create table if not exists user_coupons (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  owner_user_id uuid not null references users(id) on delete cascade,
  title text not null,
  merchant_name text not null,
  offer text not null,
  valid_until date,
  activity_id text,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

create unique index if not exists user_coupons_activity_uidx
  on user_coupons (activity_id)
  where activity_id is not null;
