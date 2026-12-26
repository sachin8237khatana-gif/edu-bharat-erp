-- One school that is only for showing the app. Nothing in it is a real child, and nothing is ever sent out from it.
alter table schools add column if not exists is_demo boolean not null default false;
