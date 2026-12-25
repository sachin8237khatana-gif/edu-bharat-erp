-- Super admin control room and the principal's desk. Every statement only adds. Nothing here drops or rewrites old rows.

-- A service key saved from the app. Only the encrypted text and its last four characters are kept.
create table if not exists platform_secrets (
  name text primary key,
  ciphertext text not null,
  hint text not null default '',
  updated_by text not null,
  updated_at timestamptz not null default now()
);

create table if not exists platform_settings (
  name text primary key,
  value text not null,
  updated_at timestamptz not null default now()
);

-- A row here means the super admin changed that feature for that school. No row means on.
create table if not exists school_features (
  school_id text not null references schools (id) on delete cascade,
  feature text not null,
  enabled boolean not null,
  primary key (school_id, feature)
);

alter table fee_invoices add column if not exists due_on date;
alter table schools add column if not exists receipt_whatsapp boolean not null default false;
alter table government_exports add column if not exists ack_no text not null default '';

-- Kept apart from learners so the main list stays light and families never receive it.
create table if not exists learner_gov (
  learner_id text primary key references learners (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  admission_no text not null default '',
  admission_date date,
  pen text not null default '',
  apaar text not null default '',
  social_category text not null default '',
  minority text not null default '',
  mother_tongue text not null default '',
  bpl boolean not null default false,
  special_needs boolean not null default false,
  rte boolean not null default false,
  updated_at timestamptz not null default now()
);
create index if not exists learner_gov_school_idx on learner_gov (school_id);

create table if not exists learner_photos (
  learner_id text primary key references learners (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  image text not null,
  updated_at timestamptz not null default now()
);

create table if not exists school_photos (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  kind text not null default 'gallery',
  title text not null default '',
  thumb text not null default '',
  image text not null,
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists school_photos_school_idx on school_photos (school_id, kind, created_at desc);

-- A parent says "I paid" with a reference. Only the office can turn it into a receipt.
create table if not exists payment_claims (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  invoice_id text not null references fee_invoices (id) on delete cascade,
  learner_id text not null references learners (id) on delete cascade,
  reference_no text not null,
  status text not null default 'pending',
  created_by text not null,
  created_at timestamptz not null default now(),
  decided_at timestamptz
);
create unique index if not exists payment_claims_open_idx on payment_claims (invoice_id) where status = 'pending';

create table if not exists receipt_links (
  token text primary key,
  school_id text not null references schools (id) on delete cascade,
  invoice_id text not null unique references fee_invoices (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists live_classes (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  class_label text not null,
  subject text not null,
  title text not null default '',
  teacher_name text not null default '',
  starts_at timestamptz not null,
  minutes integer not null default 40,
  link text not null,
  recording text not null default '',
  status text not null default 'scheduled',
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists live_classes_school_idx on live_classes (school_id, class_label, starts_at desc);

create table if not exists live_joins (
  live_id text not null references live_classes (id) on delete cascade,
  learner_id text not null references learners (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (live_id, learner_id)
);

create table if not exists leave_notes (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  learner_id text not null references learners (id) on delete cascade,
  from_day date not null,
  to_day date not null,
  reason text not null,
  status text not null default 'pending',
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists leave_notes_school_idx on leave_notes (school_id, status, from_day);

create table if not exists exam_days (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  class_label text not null,
  exam_name text not null,
  subject text not null,
  day date not null,
  start_time text not null default '',
  max_marks integer not null default 100
);
create index if not exists exam_days_school_idx on exam_days (school_id, class_label, day);

create table if not exists question_papers (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  class_label text not null,
  subject text not null,
  title text not null,
  body text not null,
  created_by text not null,
  created_at timestamptz not null default now()
);
create index if not exists question_papers_school_idx on question_papers (school_id, created_at desc);

create table if not exists batches (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  name text not null,
  subject text not null default '',
  timing text not null default '',
  teacher_name text not null default '',
  fee_paise integer not null default 0,
  created_at timestamptz not null default now()
);
create table if not exists batch_members (
  batch_id text not null references batches (id) on delete cascade,
  learner_id text not null references learners (id) on delete cascade,
  primary key (batch_id, learner_id)
);

-- Old class of every promoted child, so one tap can take a wrong promotion back.
create table if not exists promotion_log (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  title text not null,
  moved_json text not null,
  old_year text not null,
  undone boolean not null default false,
  created_by text not null,
  created_at timestamptz not null default now()
);

create table if not exists kid_progress (
  learner_id text not null references learners (id) on delete cascade,
  item text not null,
  stars integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (learner_id, item)
);

create index if not exists attendance_marks_school_day_idx on attendance_marks (school_id, day);
