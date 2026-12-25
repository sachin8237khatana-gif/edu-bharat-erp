-- Staff records, weekly timetable, monthly pay, hostel beds, stock moves, visitors, message read state.
alter table staff add column if not exists phone text not null default '';
alter table staff add column if not exists joined_on date;
alter table staff add column if not exists left_on date;
alter table staff add column if not exists monthly_paise integer not null default 0;

alter table profiles add column if not exists must_change_password boolean not null default false;

-- weekday 1 = Monday to 6 = Saturday. Old rows stay null, which means every day.
alter table timetable_slots add column if not exists weekday integer;
alter table timetable_slots add column if not exists starts_at text not null default '';
alter table timetable_slots add column if not exists ends_at text not null default '';
alter table timetable_slots add column if not exists staff_id text;
create index if not exists timetable_slots_class_idx on timetable_slots (school_id, class_label, weekday);

alter table messages add column if not exists read_at timestamptz;
create index if not exists messages_learner_idx on messages (school_id, learner_id, created_at);

alter table salary_slips add column if not exists month text;
alter table salary_slips add column if not exists gross_paise integer;
alter table salary_slips add column if not exists cut_note text not null default '';
alter table salary_slips add column if not exists paid_on date;
alter table salary_slips add column if not exists method text not null default '';
create unique index if not exists salary_slips_month_idx on salary_slips (school_id, staff_id, month) where month is not null;

alter table fee_invoices add column if not exists part_of text;

create table if not exists hostel_beds (
  learner_id text primary key references learners (id) on delete cascade,
  school_id text not null references schools (id) on delete cascade,
  room_id text not null references hostel_rooms (id) on delete cascade,
  since date not null default current_date
);
create index if not exists hostel_beds_room_idx on hostel_beds (room_id);

create table if not exists stock_moves (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  item_id text not null references inventory_items (id) on delete cascade,
  change integer not null,
  note text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists stock_moves_school_idx on stock_moves (school_id, created_at desc);

create table if not exists visitors (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  name text not null,
  phone text not null default '',
  purpose text not null default '',
  meets text not null default '',
  came_at timestamptz not null default now(),
  left_at timestamptz
);
create index if not exists visitors_school_idx on visitors (school_id, came_at desc);
