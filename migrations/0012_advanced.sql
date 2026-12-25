-- Campus tools that the office records itself. Recognition text is not a government verification.

alter table schools add column if not exists recognition_no text not null default '';
alter table schools add column if not exists affiliation text not null default '';
alter table schools add column if not exists recognition_expires date;

create table if not exists bus_stops (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  route_id text not null references bus_routes (id) on delete cascade,
  name text not null,
  sort_order integer not null default 0
);

create table if not exists bus_boardings (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  learner_id text not null,
  route_id text,
  kind text not null,
  stop_name text not null default '',
  recorded_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists bus_boardings_school_idx on bus_boardings (school_id, created_at desc);

create table if not exists library_loans (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  book_id text not null,
  learner_id text not null,
  issued_on date not null default current_date,
  due_on date not null,
  returned_on date
);
create index if not exists library_loans_school_idx on library_loans (school_id, returned_on);

create table if not exists safety_contacts (
  learner_id text primary key,
  school_id text not null references schools (id) on delete cascade,
  pickup_name text not null default '',
  pickup_phone text not null default '',
  note text not null default ''
);

create table if not exists incidents (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  learner_id text,
  kind text not null,
  body text not null,
  status text not null default 'open',
  reported_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists incidents_school_idx on incidents (school_id, created_at desc);

create table if not exists calendar_items (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  title text not null,
  day date not null,
  kind text not null default 'event'
);

create table if not exists fee_concessions (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  learner_id text not null,
  title text not null,
  amount_paise integer not null,
  created_at timestamptz not null default now()
);

create table if not exists staff_attendance (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  staff_id text not null,
  day date not null,
  status text not null,
  unique (school_id, staff_id, day)
);
