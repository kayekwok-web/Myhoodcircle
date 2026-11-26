create table if not exists contacts (
  id bigserial primary key,
  category text not null check (category in ('government', 'organisation', 'social')),
  name text not null,
  contact text not null default '',
  source_url text not null default '',
  event_description text not null default '',
  notes text not null default '',
  status text not null default 'new' check (status in ('new', 'emailed', 'unsubscribed', 'bounced')),
  corporate_confirmed boolean not null default false,
  dedupe_key text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  last_emailed_at timestamptz
);

create unique index if not exists contacts_dedupe_key_idx on contacts (dedupe_key);
create index if not exists contacts_category_idx on contacts (category, status);

create table if not exists suppressions (
  email text primary key,
  reason text not null default 'unsubscribed',
  created_at timestamptz not null default now()
);

create table if not exists campaign_templates (
  campaign text primary key check (campaign in ('A', 'B')),
  subject text not null,
  body text not null,
  updated_at timestamptz not null default now()
);

create table if not exists send_runs (
  id bigserial primary key,
  campaign text not null check (campaign in ('A', 'B')),
  subject text not null,
  body text not null,
  mode text not null check (mode in ('dry-run', 'live')),
  base_url text not null default '',
  total integer not null default 0,
  status text not null default 'running' check (status in ('running', 'done', 'cancelled')),
  last_step_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists send_queue (
  id bigserial primary key,
  run_id bigint not null references send_runs (id) on delete cascade,
  contact_id bigint not null,
  email text not null,
  state text not null default 'queued' check (state in ('queued', 'sending', 'sent', 'dry-run', 'failed', 'skipped')),
  detail text not null default '',
  updated_at timestamptz not null default now(),
  unique (run_id, contact_id)
);

create table if not exists send_log (
  id bigserial primary key,
  run_id bigint,
  contact_id bigint,
  recipient text not null,
  campaign text not null,
  kind text not null default 'campaign' check (kind in ('campaign', 'test')),
  mode text not null,
  result text not null,
  detail text not null default '',
  preview text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists send_log_created_idx on send_log (created_at desc);

create table if not exists search_runs (
  id bigserial primary key,
  scope text not null,
  collect text not null default '',
  query text not null,
  start_index integer not null default 1,
  provider text not null,
  found integer not null default 0,
  added integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists app_settings (
  key text primary key,
  value text not null
);
