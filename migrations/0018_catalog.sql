-- Shared books and tests. Super admin edits them. Every school reads the same class list.

create table if not exists catalog_books (
  id text primary key,
  class_label text not null,
  subject text not null,
  title text not null,
  language text not null default 'Hindi',
  code text not null default '',
  parts integer not null default 1,
  link text not null default '',
  body text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists catalog_books_class_idx on catalog_books (class_label, title);

create table if not exists catalog_tests (
  id text primary key,
  class_label text not null,
  subject text not null,
  title text not null,
  created_at timestamptz not null default now()
);
create index if not exists catalog_tests_class_idx on catalog_tests (class_label, title);

create table if not exists catalog_questions (
  id text primary key,
  test_id text not null references catalog_tests (id) on delete cascade,
  prompt text not null,
  options_json text not null,
  answer_index integer not null,
  sort_order integer not null default 0
);

create table if not exists catalog_attempts (
  id text primary key,
  user_id text not null,
  learner_id text not null,
  test_id text not null references catalog_tests (id) on delete cascade,
  score integer not null,
  total integer not null,
  created_at timestamptz not null default now()
);
create index if not exists catalog_attempts_learner_idx on catalog_attempts (learner_id, test_id, created_at desc);
