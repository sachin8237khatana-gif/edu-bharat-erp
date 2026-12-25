-- Pickup codes, PTM slots, and support tickets. No Aadhaar column.

create table if not exists pickup_codes (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  learner_id text not null,
  code text not null,
  expires_at timestamptz not null,
  used_at timestamptz
);
create index if not exists pickup_codes_school_idx on pickup_codes (school_id, expires_at desc);

create table if not exists ptm_slots (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  day date not null,
  label text not null,
  learner_id text,
  booked_by text,
  status text not null default 'open'
);

create table if not exists support_tickets (
  id text primary key,
  school_id text,
  user_id text not null,
  body text not null,
  status text not null default 'open',
  created_at timestamptz not null default now()
);
create index if not exists support_tickets_status_idx on support_tickets (status, created_at desc);
