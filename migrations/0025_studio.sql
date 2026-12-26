-- Whiteboards, slides, OMR answer sheets and each school's own web page.
create table if not exists class_boards (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  class_label text not null,
  title text not null,
  body text not null,
  shared boolean not null default false,
  live boolean not null default false,
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists class_boards_school_idx on class_boards (school_id, class_label, updated_at desc);

create table if not exists class_decks (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  class_label text not null,
  subject text not null default '',
  title text not null,
  theme text not null default 'green',
  body text not null,
  slides integer not null default 0,
  shared boolean not null default false,
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists class_decks_school_idx on class_decks (school_id, class_label, updated_at desc);

create table if not exists omr_tests (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  assessment_id text not null references assessments (id) on delete cascade,
  class_label text not null,
  tag integer not null,
  questions integer not null,
  right_marks integer not null,
  minus_part numeric not null default 0,
  answer_key text not null,
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists omr_tests_school_idx on omr_tests (school_id, created_at desc);

create table if not exists omr_sheets (
  test_id text not null references omr_tests (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  learner_id text not null references learners (id) on delete cascade,
  sheet_no integer not null,
  answers text,
  score numeric,
  checked boolean not null default false,
  scanned_at timestamptz,
  primary key (test_id, learner_id),
  unique (test_id, sheet_no)
);

create table if not exists school_sites (
  school_id text primary key references schools (id) on delete cascade,
  published boolean not null default false,
  body text not null,
  updated_at timestamptz not null default now()
);
