-- Email ownership is proven via Cursor-verified identity + domain allowlist.
-- Remove unused self-serve email-token columns from the earlier attempt.

alter table users drop column if exists email_verify_token_hash;
alter table users drop column if exists email_verified_at;
