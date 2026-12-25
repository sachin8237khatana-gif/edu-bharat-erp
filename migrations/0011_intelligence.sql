-- Government report preparation. Edu Bharat stores the school's own UDISE code and an export log.
-- It does not store a government portal password and it does not submit to UDISE+ by itself.

alter table schools add column if not exists udise_code text not null default '';

create table if not exists government_exports (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  kind text not null,
  prepared_by text not null,
  status text not null default 'prepared',
  row_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists government_exports_school_idx on government_exports (school_id, created_at desc);
