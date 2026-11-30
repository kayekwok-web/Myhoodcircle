-- Shared location database: saved_places grows into the app's own place index.
-- scope 'public' places are searchable by every organiser; 'personal' only by their owner.
alter table saved_places
  add column if not exists address text not null default '',
  add column if not exists postcode text not null default '',
  add column if not exists scope text not null default 'public',
  add column if not exists owner_user_id uuid references users(id) on delete cascade,
  add column if not exists search_text text not null default '',
  add column if not exists updated_at timestamptz not null default now();

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'saved_places_scope_check') then
    alter table saved_places add constraint saved_places_scope_check check (scope in ('public', 'personal'));
  end if;
end $$;

drop index if exists saved_places_label_norm_uidx;
update saved_places set search_text = label_norm where search_text = '';
create unique index if not exists saved_places_public_osm_uidx
  on saved_places (osm_id) where osm_id is not null and scope = 'public';
create index if not exists saved_places_search_idx on saved_places (search_text);
create index if not exists saved_places_postcode_idx on saved_places (lower(postcode));
create index if not exists saved_places_owner_idx on saved_places (owner_user_id);

-- Each pin keeps its own coordinates; location_id only records which shared place it came from.
alter table activity_pins
  add column if not exists scope text not null default 'activity',
  add column if not exists location_id uuid references saved_places(id) on delete set null,
  add column if not exists address text not null default '';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'activity_pins_scope_check') then
    alter table activity_pins add constraint activity_pins_scope_check check (scope in ('public', 'saved', 'activity'));
  end if;
end $$;

alter table user_activities
  add column if not exists highlights text not null default '',
  add column if not exists price_rows jsonb not null default '[]',
  add column if not exists booking_mode text not null default 'drop_in',
  add column if not exists location_tags text[] not null default '{}',
  add column if not exists location_tags_other text not null default '',
  add column if not exists occurrence_changes jsonb not null default '[]';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'user_activities_booking_mode_check') then
    alter table user_activities add constraint user_activities_booking_mode_check
      check (booking_mode in ('drop_in', 'required', 'recommended'));
  end if;
end $$;

-- Activities saved with the old single price choice get equivalent price rows.
update user_activities
set price_rows = case price_kind
  when 'paid' then jsonb_build_array(jsonb_build_object(
    'kind', 'age', 'ageMin', null, 'ageMax', null,
    'price', price_amount, 'remarks', case when price_from then 'From' else '' end))
  when 'donation' then jsonb_build_array(jsonb_build_object(
    'kind', 'tag', 'tag', 'donation', 'ageMin', null, 'ageMax', null, 'price', '', 'remarks', ''))
  else '[]'::jsonb end
where price_rows = '[]'::jsonb and price_kind in ('paid', 'donation');

alter table organiser_profiles
  add column if not exists hide_personal_part boolean not null default true,
  add column if not exists logo_key text;

create table if not exists organiser_logos (
  profile_id uuid primary key references organiser_profiles(id) on delete cascade,
  key text not null unique,
  content_type text not null check (content_type in ('image/png', 'image/jpeg', 'image/webp')),
  data bytea not null,
  updated_at timestamptz not null default now()
);
