create table if not exists coupon_reports (
  id uuid primary key default gen_random_uuid(),
  coupon_id text not null,
  coupon_title text not null default '',
  user_id uuid references users(id) on delete set null,
  reason text not null check (
    reason in ('wrong_info', 'spam', 'inappropriate', 'other')
  ),
  details text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists coupon_reports_coupon_id_idx
  on coupon_reports (coupon_id);
