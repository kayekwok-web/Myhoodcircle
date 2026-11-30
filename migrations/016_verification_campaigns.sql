-- Yearly organiser verification. A campaign is one year's round; the job is
-- batch-safe and resumable because all progress lives in verification_profile_state.

create table if not exists app_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists verification_campaigns (
  id serial primary key,
  year int not null unique,
  starts_on date not null,
  earliest_hide_on date not null,
  eligible_after_months int not null default 6 check (eligible_after_months >= 0),
  reminder_after_days int not null default 14 check (reminder_after_days >= 0),
  hide_after_reminder_days int not null default 14 check (hide_after_reminder_days >= 0),
  batch_size int not null default 500 check (batch_size > 0),
  created_at timestamptz not null default now()
);

create table if not exists verification_profile_state (
  campaign_id int not null references verification_campaigns(id) on delete cascade,
  profile_id uuid not null references organiser_profiles(id) on delete cascade,
  first_email_queued_at timestamptz,
  first_email_sent_at timestamptz,
  reminder_queued_at timestamptz,
  reminder_sent_at timestamptz,
  verified_in_campaign_at timestamptz,
  hidden_at timestamptz,
  primary key (campaign_id, profile_id)
);
create index if not exists verification_profile_state_profile_idx
  on verification_profile_state (profile_id);
