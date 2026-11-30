-- Activities posted under an organiser profile, with the richer create form's
-- fields, co-organisers, and coupon pausing.

alter table user_activities
  add column if not exists organiser_profile_id uuid references organiser_profiles(id) on delete set null,
  add column if not exists category text not null default '',
  add column if not exists notes text not null default '',
  add column if not exists all_day boolean not null default false,
  add column if not exists age_tags text[] not null default '{}',
  add column if not exists wheelchair text not null default '',
  add column if not exists facilities text[] not null default '{}',
  add column if not exists price_kind text not null default '',
  add column if not exists price_amount text not null default '',
  add column if not exists price_from boolean not null default false,
  add column if not exists booking_url text not null default '',
  add column if not exists location_label text not null default '',
  add column if not exists location_lat double precision,
  add column if not exists location_lng double precision,
  add column if not exists contact jsonb not null default '{}',
  add column if not exists recurrence_count int,
  add column if not exists recurrence_skip text[] not null default '{}',
  add column if not exists notify_savers boolean not null default true,
  add column if not exists cancelled_at timestamptz;

create index if not exists user_activities_profile_idx on user_activities (organiser_profile_id);

alter table activity_pins
  add column if not exists point_type text not null default 'other';

alter table user_coupons
  add column if not exists organiser_profile_id uuid references organiser_profiles(id) on delete set null,
  add column if not exists paused_at timestamptz,
  add column if not exists payment_required boolean not null default false;

create index if not exists user_coupons_profile_idx on user_coupons (organiser_profile_id);

-- Co-organisers edit an activity's content but never own it.
create table if not exists activity_co_organisers (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references user_activities(id) on delete cascade,
  invited_email text not null check (invited_email = lower(btrim(invited_email))),
  user_id uuid references users(id) on delete cascade,
  invited_by uuid references users(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  unique (activity_id, invited_email)
);
create index if not exists activity_co_organisers_user_idx on activity_co_organisers (user_id);
