-- One end-of-day call and SMS bill per school. Kept apart from notices and notifications,
-- so a teacher, parent, or student workspace never loads it.

create table if not exists office_notices (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  day date not null,
  calls integer not null default 0,
  messages integer not null default 0,
  failed integer not null default 0,
  amount_paise integer not null default 0,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (school_id, day)
);
