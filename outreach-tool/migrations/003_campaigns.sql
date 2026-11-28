create table if not exists campaigns (
  key text primary key,
  name text not null,
  description text not null default '',
  category text not null check (category in ('government', 'organisation')),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into campaigns (key, name, description, category, position) values
  ('A', 'Government departments', 'Councils and other public bodies. Posting events on My Hood Circle is free for them.', 'government', 1),
  ('B', 'Private organisations and charities', 'Private organisations and charities that register by 31 December 2026.', 'organisation', 2)
on conflict (key) do nothing;

alter table campaign_templates drop constraint if exists campaign_templates_campaign_check;
alter table send_runs drop constraint if exists send_runs_campaign_check;
