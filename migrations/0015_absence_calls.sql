-- One automated voice call per absent child per day. The phone number stays on the server.

create table if not exists absence_calls (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  learner_id text not null,
  day date not null,
  phone text not null default '',
  status text not null,
  detail text not null default '',
  created_at timestamptz not null default now(),
  unique (learner_id, day)
);
create index if not exists absence_calls_school_idx on absence_calls (school_id, day desc);
