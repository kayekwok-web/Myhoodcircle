-- MHC app accounts + organiser-created activities with map pins
-- gen_random_uuid() is available on hosted Postgres and local PGlite.

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  password_hash text not null,
  display_name text not null default '',
  postcode text,
  role text not null default 'user' check (role in ('user', 'organiser')),
  org_domain text,
  org_verified boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists user_activities (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  name text not null,
  organisation_name text not null,
  owner_user_id uuid not null references users(id) on delete cascade,
  keywords text[] not null default '{}',
  suitable_for_text text,
  age_min int,
  age_max int,
  starts_at timestamptz,
  ends_at timestamptz,
  published boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists activity_pins (
  id uuid primary key default gen_random_uuid(),
  activity_id uuid not null references user_activities(id) on delete cascade,
  label text not null,
  description text not null default '',
  lat double precision not null,
  lng double precision not null,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists activity_pins_activity_id_idx on activity_pins (activity_id);
create index if not exists user_activities_owner_idx on user_activities (owner_user_id);
