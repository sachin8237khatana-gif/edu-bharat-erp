-- Invite codes expire and can be used once. Existing codes get a 7-day window from when they were created.
alter table invites add column if not exists expires_at timestamptz;
alter table invites add column if not exists used_at timestamptz;
alter table invites add column if not exists used_by text;

update invites
set expires_at = created_at + interval '7 days'
where expires_at is null;
