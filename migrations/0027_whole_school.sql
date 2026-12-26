-- From the first enquiry to the transfer certificate. Every statement adds. No row is dropped or rewritten.

-- A child who left keeps the whole record in learners_all. "learners" is now the children who are here, so every
-- desk, count, login and message leaves out a child the day the transfer certificate is made.
alter table learners rename to learners_all;
alter table learners_all add column if not exists left_on date;
alter table learners_all add column if not exists left_reason text not null default '';
create view learners as select * from learners_all where left_on is null;

alter table learner_gov add column if not exists blood_group text not null default '';
alter table learner_gov add column if not exists health_note text not null default '';
create index if not exists learner_gov_admission_idx on learner_gov (school_id, upper(admission_no));

-- Wrong tries at the login door. Rows older than a day are removed by the app.
create table if not exists login_tries (
  id text primary key,
  key text not null,
  created_at timestamptz not null default now()
);
create index if not exists login_tries_key_idx on login_tries (key, created_at desc);
-- A short pass between "the birth date is right" and "here is my new password". Only its hash is kept.
create table if not exists login_tickets (
  hash text primary key,
  school_id text not null references schools (id) on delete cascade,
  learner_id text not null references learners_all (id) on delete cascade,
  expires_at timestamptz not null
);

create table if not exists class_subjects (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  class_label text not null,
  name text not null,
  sort_order integer not null default 0,
  created_by text not null,
  created_at timestamptz not null default now()
);
create unique index if not exists class_subjects_name_idx on class_subjects (school_id, class_label, lower(name));

alter table live_classes add column if not exists deck_id text;
alter table live_classes add column if not exists slide_no integer not null default 0;
alter table live_classes add column if not exists slides_on boolean not null default false;

create table if not exists enquiries (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  child_name text not null,
  parent_name text not null default '',
  phone text not null default '',
  class_label text not null default '',
  source text not null default '',
  note text not null default '',
  status text not null default 'new',
  follow_on date,
  learner_id text,
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists enquiries_school_idx on enquiries (school_id, status, follow_on);

create table if not exists admission_papers (
  id text primary key,
  application_id text not null references admission_applications (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  kind text not null,
  image text not null,
  created_at timestamptz not null default now()
);
create index if not exists admission_papers_application_idx on admission_papers (application_id);

alter table admission_applications add column if not exists reply text not null default '';
alter table certificates add column if not exists number text not null default '';
alter table certificates add column if not exists facts text not null default '';

-- One report for a day and one for a month, written by the app for the office.
create table if not exists school_reports (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  kind text not null,
  period text not null,
  facts text not null,
  advice text not null default '',
  created_at timestamptz not null default now(),
  unique (school_id, kind, period)
);

create table if not exists syllabus_items (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  class_label text not null,
  subject text not null,
  title text not null,
  sort_order integer not null default 0,
  done_on date,
  done_by text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists syllabus_items_class_idx on syllabus_items (school_id, class_label, subject, sort_order);

create table if not exists doubts (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  learner_id text not null references learners_all (id) on delete cascade,
  class_label text not null,
  subject text not null,
  body text not null,
  image text not null default '',
  answer text not null default '',
  answered_by text not null default '',
  answered_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists doubts_school_idx on doubts (school_id, class_label, created_at desc);

-- A school's own social accounts. The key is kept encrypted, and each row belongs to one school.
create table if not exists school_social (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  kind text not null,
  account_id text not null,
  name text not null,
  link text not null default '',
  secret text not null default '',
  problem text not null default '',
  created_by text not null,
  created_at timestamptz not null default now(),
  unique (school_id, kind, account_id)
);
create table if not exists social_states (
  state text primary key,
  school_id text not null references schools (id) on delete cascade,
  user_id text not null,
  kind text not null,
  data text not null default '',
  created_at timestamptz not null default now()
);
create table if not exists social_posts (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  body text not null,
  image text not null default '',
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists social_posts_school_idx on social_posts (school_id, created_at desc);
create table if not exists social_sends (
  post_id text not null references social_posts (id) on delete cascade,
  social_id text not null,
  kind text not null,
  name text not null default '',
  status text not null,
  link text not null default '',
  detail text not null default '',
  primary key (post_id, social_id)
);

-- When a mark was written. Older marks keep no date and count only in the full view.
alter table assessment_scores add column if not exists created_at timestamptz;
alter table assessment_scores alter column created_at set default now();
