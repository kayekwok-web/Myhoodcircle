-- Entry details (booking by link or phone), a free-text spot inside the location, and declined co-organiser invites.
alter table user_activities
  add column if not exists booking_phone text not null default '',
  add column if not exists location_detail text not null default '';

alter table activity_co_organisers
  add column if not exists declined_at timestamptz;
alter table activity_co_organisers drop constraint if exists activity_co_organisers_status_check;
alter table activity_co_organisers
  add constraint activity_co_organisers_status_check check (status in ('pending', 'accepted', 'rejected'));
