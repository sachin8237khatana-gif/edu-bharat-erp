-- Online admission. One application belongs to one school. A parent may send the same child to several schools.

create table if not exists admission_settings (
  school_id text primary key references schools (id) on delete cascade,
  open_on date,
  close_on date,
  classes text not null default 'Nursery,LKG,UKG,1,2,3,4,5,6,7,8,9,10,11,12',
  seats integer not null default 40,
  fee_rupees integer not null default 0,
  instructions text not null default '',
  documents text not null default 'Photo, Birth certificate, Previous marksheet'
);

create table if not exists admission_applications (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  number text not null unique,
  status text not null default 'new',
  student_name text not null,
  dob date,
  gender text not null default '',
  father_name text not null default '',
  mother_name text not null default '',
  phone text not null,
  address text not null default '',
  previous_school text not null default '',
  previous_class text not null default '',
  applying_class text not null,
  document_note text not null default '',
  learner_id text,
  created_at timestamptz not null default now()
);
create index if not exists admission_applications_school_idx on admission_applications (school_id, created_at desc);
create index if not exists admission_applications_phone_idx on admission_applications (phone, created_at desc);
