alter table contacts add column if not exists incorporation_status text not null default 'unknown';
alter table contacts add column if not exists incorporation_signals text not null default '';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'contacts_incorporation_status_check') then
    alter table contacts
      add constraint contacts_incorporation_status_check
      check (incorporation_status in ('incorporated', 'unincorporated', 'unknown'));
  end if;
end $$;

create index if not exists contacts_incorporation_idx on contacts (incorporation_status);
