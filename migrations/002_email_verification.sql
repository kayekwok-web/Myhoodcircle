-- Email ownership check before organiser privileges

alter table users add column if not exists email_verify_token_hash text;
alter table users add column if not exists email_verified_at timestamptz;

-- Existing rows (if any) stay unverified until they confirm email.
update users set org_verified = false where email_verified_at is null;
