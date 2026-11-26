-- SEND provision on organiser activities: none | welcome | only.
--   none    no particular SEND provision (default)
--   welcome open to children with SEND and to other children too
--   only    for children with SEND only
-- Activities were never saved with a SEND flag before this column, so every
-- existing row correctly starts at 'none'. Seed activities set it in code.

alter table user_activities
  add column if not exists send_access text not null default 'none';

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'user_activities_send_access_check'
  ) then
    alter table user_activities
      add constraint user_activities_send_access_check
      check (send_access in ('none', 'welcome', 'only'));
  end if;
end $$;
