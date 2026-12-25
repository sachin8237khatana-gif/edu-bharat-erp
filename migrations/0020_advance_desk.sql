-- Duty swaps and a class video room. Chapters can point at a page in a hosted PDF.

create table if not exists substitutions (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  day date not null,
  class_label text not null,
  period_no integer not null,
  absent_name text not null,
  substitute_name text not null,
  subject text not null default '',
  unique (school_id, day, class_label, period_no)
);

create table if not exists class_rooms (
  school_id text not null references schools (id) on delete cascade,
  class_label text not null,
  room_code text not null,
  primary key (school_id, class_label)
);

alter table catalog_chapters add column if not exists start_page integer not null default 1;
