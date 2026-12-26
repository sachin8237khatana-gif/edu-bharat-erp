-- WhatsApp updates to parents. Every statement only adds. Nothing here drops or rewrites old rows.

-- One row per school that has opened the WhatsApp desk. A school sends nothing until it switches this on itself.
create table if not exists wa_schools (
  school_id text primary key references schools (id) on delete cascade,
  enabled boolean not null default false,
  lang text not null default 'hi',
  off_kinds text not null default '',
  consent_by text not null default '',
  consent_at timestamptz,
  updated_at timestamptz not null default now()
);

-- The approved wording at Meta, as last read from there.
create table if not exists wa_templates (
  kind text not null,
  lang text not null,
  name text not null,
  status text not null default 'NONE',
  category text not null default '',
  reason text not null default '',
  checked_at timestamptz not null default now(),
  primary key (kind, lang)
);

-- The line every message waits in. The dedupe key keeps one event from being sent twice to one child.
create table if not exists wa_messages (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  learner_id text references learners (id) on delete set null,
  kind text not null,
  lang text not null,
  phone text not null,
  params jsonb not null,
  ref text not null default '',
  dedupe text not null,
  status text not null default 'queued',
  detail text not null default '',
  wamid text,
  tries integer not null default 0,
  priority integer not null default 5,
  paise integer not null default 0,
  next_at timestamptz not null default now(),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (school_id, dedupe)
);
create index if not exists wa_messages_line_idx on wa_messages (priority, next_at) where status = 'queued';
create index if not exists wa_messages_school_idx on wa_messages (school_id, created_at desc);
create unique index if not exists wa_messages_wamid_idx on wa_messages (wamid) where wamid is not null;
create index if not exists wa_messages_accepted_idx on wa_messages (accepted_at) where accepted_at is not null;

-- A number that asked for no more messages. It holds for every school.
create table if not exists wa_optouts (
  phone text primary key,
  source text not null default '',
  created_at timestamptz not null default now()
);

-- A daily job runs once a day for each school, whoever wakes it.
create table if not exists wa_runs (
  school_id text not null references schools (id) on delete cascade,
  job text not null,
  day date not null,
  primary key (school_id, job, day)
);

alter table voice_switch add column if not exists whatsapp_paise integer not null default 0;
alter table school_usage_bills add column if not exists whatsapp integer not null default 0;
alter table office_notices add column if not exists whatsapp integer not null default 0;
