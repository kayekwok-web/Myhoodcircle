-- Owner's choice: keep this profile's contact email off its activities. The profile itself still shows.
alter table organiser_profiles
  add column if not exists hide_email_from_public boolean not null default false;
