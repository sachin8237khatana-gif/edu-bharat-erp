-- A parent or student invite can name the child it unlocks.
alter table invites add column if not exists learner_id text;
