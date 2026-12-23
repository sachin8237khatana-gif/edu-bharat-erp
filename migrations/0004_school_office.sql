-- Admission details, private papers, register scans, and the AI gateway.
-- File bytes stay in this database. They are not on a public URL.

alter table schools add column if not exists upi_id text not null default '';
alter table schools add column if not exists upi_name text not null default '';

alter table learners add column if not exists dob text not null default '';
alter table learners add column if not exists gender text not null default '';
alter table learners add column if not exists address text not null default '';
alter table learners add column if not exists mother_name text not null default '';
alter table learners add column if not exists previous_school text not null default '';

create table if not exists scan_batches (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  created_by text not null,
  page_count integer not null,
  created_at timestamptz not null default now()
);

create table if not exists scan_rows (
  id text primary key,
  batch_id text not null references scan_batches (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  page_no integer not null,
  name text not null default '',
  father_name text not null default '',
  mother_name text not null default '',
  dob text not null default '',
  gender text not null default '',
  class_label text not null default '',
  address text not null default '',
  phone text not null default '',
  previous_school text not null default '',
  status text not null default 'draft',
  learner_id text,
  created_at timestamptz not null default now()
);
create index if not exists scan_rows_school_idx on scan_rows (school_id, created_at desc);

create table if not exists student_documents (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  learner_id text not null references learners (id) on delete cascade,
  uploaded_by text not null,
  category text not null,
  file_key text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes integer not null,
  status text not null default 'pending',
  rejection_reason text not null default '',
  file_data text not null,
  created_at timestamptz not null default now()
);
create index if not exists student_documents_learner_idx on student_documents (learner_id);

create table if not exists document_access_logs (
  id text primary key,
  document_id text,
  school_id text not null,
  user_id text not null,
  action text not null,
  created_at timestamptz not null default now()
);
create index if not exists document_access_idx on document_access_logs (school_id, created_at desc);

create table if not exists ai_providers (
  id text primary key,
  school_id text,
  provider_name text not null,
  key_ciphertext text not null default '',
  key_hint text not null default '',
  base_url text not null,
  is_active boolean not null default true,
  priority integer not null default 100,
  created_at timestamptz not null default now()
);

create table if not exists ai_models (
  id text primary key,
  provider_id text not null references ai_providers (id) on delete cascade,
  model_name text not null,
  alias text not null,
  priority integer not null default 100,
  is_active boolean not null default true
);

create table if not exists ai_prompts (
  id text primary key,
  school_id text,
  prompt_key text not null,
  template_text text not null,
  version integer not null default 1,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists ai_usage_logs (
  id text primary key,
  school_id text,
  user_id text not null,
  model_used text not null,
  tokens integer not null default 0,
  purpose text not null,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_school_idx on ai_usage_logs (school_id, created_at desc);
