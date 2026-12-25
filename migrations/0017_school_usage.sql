-- Per-school call and SMS choice, and the day's usage bill. Nothing is charged until the school turns a channel on.

create table if not exists school_notify (
  school_id text primary key references schools (id) on delete cascade,
  calls_enabled boolean not null default false,
  messages_enabled boolean not null default false
);

alter table voice_switch add column if not exists call_paise integer not null default 0;
alter table voice_switch add column if not exists message_paise integer not null default 0;

create table if not exists school_usage_bills (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  day date not null,
  calls integer not null default 0,
  messages integer not null default 0,
  amount_paise integer not null default 0,
  unique (school_id, day)
);

create table if not exists school_sms (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  learner_id text not null,
  day date not null,
  phone text not null default '',
  status text not null,
  unique (learner_id, day)
);
