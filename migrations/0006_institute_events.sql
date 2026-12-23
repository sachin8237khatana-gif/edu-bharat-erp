-- Shared campus timeline. Summaries only. No papers, phones, or payroll amounts.
create table if not exists institute_events (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  actor_user_id text not null,
  entity_type text not null,
  entity_id text not null default '',
  learner_id text references learners (id) on delete set null,
  class_label text,
  audience text not null,
  summary text not null,
  created_at timestamptz not null default now(),
  check (audience in ('family', 'staff', 'office'))
);

create index if not exists institute_events_school_idx on institute_events (school_id, created_at desc);
