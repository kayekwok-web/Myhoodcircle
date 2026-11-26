-- Profile fields, avatar storage and the language setting.
-- Avatars live in their own table so reading a user never loads image bytes.
-- `key` is random and changes on every upload; it is the only public handle.

alter table users
  add column if not exists bio text not null default '',
  add column if not exists language text not null default 'en';

create table if not exists user_avatars (
  user_id uuid primary key references users(id) on delete cascade,
  key text not null unique,
  content_type text not null check (content_type in ('image/png', 'image/jpeg', 'image/webp')),
  data bytea not null,
  updated_at timestamptz not null default now()
);
