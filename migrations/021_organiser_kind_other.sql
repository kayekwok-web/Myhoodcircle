-- Allow the "Others" organiser type.
alter table organiser_profiles drop constraint if exists organiser_profiles_kind_check;
alter table organiser_profiles
  add constraint organiser_profiles_kind_check
  check (kind in ('government', 'business', 'charity', 'community', 'performer', 'other', 'myself'));
