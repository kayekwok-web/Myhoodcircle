-- Organiser profiles (up to 10 custom ones per user, plus the always-present
-- "Myself" profile), verified emails and 6-digit email codes.
-- Every statement is idempotent: the local database replays all migrations on start.

create table if not exists organiser_profiles (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null references users(id) on delete cascade,
  kind text not null check (
    kind in ('government', 'business', 'charity', 'community', 'performer', 'myself')
  ),
  organiser_name text not null,
  -- Private. Used only for platform-to-organiser contact; never shown publicly.
  email text not null check (email = lower(btrim(email))),
  show_domain boolean not null default false,
  default_address text not null default '',
  default_phone text not null default '',
  default_website text not null default '',
  is_default boolean not null default false,
  status text not null default 'active' check (status in ('active', 'hidden')),
  verified_at timestamptz,
  last_verified_at timestamptz,
  hidden_at timestamptz,
  -- Set once co-organisers have been told the profile is hidden (see section on copying).
  copy_notice_queued_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists organiser_profiles_one_default_uidx
  on organiser_profiles (owner_user_id) where is_default;
create index if not exists organiser_profiles_owner_idx on organiser_profiles (owner_user_id);
create index if not exists organiser_profiles_verify_idx
  on organiser_profiles (status, last_verified_at);

-- Emails this account has proven it controls (account email + verified profile emails).
create table if not exists account_verified_emails (
  user_id uuid not null references users(id) on delete cascade,
  email text not null check (email = lower(btrim(email))),
  verified_at timestamptz not null default now(),
  primary key (user_id, email)
);

-- Single-use 6-digit codes. Only a hash is stored.
create table if not exists email_verification_codes (
  id bigserial primary key,
  user_id uuid not null references users(id) on delete cascade,
  email text not null check (email = lower(btrim(email))),
  code_hash text not null,
  expires_at timestamptz not null,
  attempts int not null default 0,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists email_verification_codes_lookup_idx
  on email_verification_codes (user_id, email, created_at desc);

-- Every existing account gets its "Myself" profile, already verified.
insert into account_verified_emails (user_id, email)
select id, lower(btrim(email)) from users
on conflict do nothing;

insert into organiser_profiles
  (owner_user_id, kind, organiser_name, email, show_domain, is_default, verified_at, last_verified_at)
select u.id, 'myself',
       coalesce(nullif(btrim(u.display_name), ''), split_part(u.email, '@', 1)),
       lower(btrim(u.email)), false, true, now(), now()
from users u
where not exists (
  select 1 from organiser_profiles p where p.owner_user_id = u.id and p.is_default
);
