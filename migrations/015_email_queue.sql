-- Durable outgoing email queue. Request handlers only insert rows; the worker
-- (src/lib/email-queue.ts) sends them in rate-limited batches with retries.

create table if not exists email_queue (
  id bigserial primary key,
  kind text not null,
  to_email text not null check (to_email = lower(btrim(to_email))),
  to_user_id uuid references users(id) on delete set null,
  subject text not null,
  text_body text not null,
  html_body text not null default '',
  headers jsonb not null default '{}',
  -- Facts the worker re-checks just before sending (profile still hidden, etc.).
  payload jsonb not null default '{}',
  dedupe_key text unique,
  priority int not null default 5,
  status text not null default 'pending'
    check (status in ('pending', 'sending', 'sent', 'failed', 'skipped')),
  attempts int not null default 0,
  max_attempts int not null default 5,
  next_attempt_at timestamptz not null default now(),
  locked_at timestamptz,
  last_error text,
  provider_id text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);

create index if not exists email_queue_due_idx
  on email_queue (priority, next_attempt_at, id) where status = 'pending';
create index if not exists email_queue_status_idx on email_queue (status, created_at);

-- Addresses the provider reported as bounced/complained ('failed') or that
-- opted out of promotional content ('unsubscribed'). 'failed' always wins.
create table if not exists email_address_status (
  email text primary key check (email = lower(btrim(email))),
  status text not null check (status in ('failed', 'unsubscribed')),
  reason text not null default '',
  updated_at timestamptz not null default now()
);
