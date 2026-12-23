-- Live schools are approved by the platform owner. Requests are not campuses.

alter table schools add column if not exists is_live boolean not null default false;
alter table schools add column if not exists cover_photo_url text not null default '';
alter table schools add column if not exists city text not null default '';
alter table schools add column if not exists driver_enabled boolean not null default false;
alter table schools add column if not exists role_teacher boolean not null default true;
alter table schools add column if not exists role_parent boolean not null default true;
alter table schools add column if not exists role_student boolean not null default true;

update schools set is_live = true where org_code is not null;
update schools set city = district where city = '';

alter table staff add column if not exists user_id text;
alter table staff add column if not exists must_change_password boolean not null default false;

create table if not exists school_requests (
  id text primary key,
  school_name text not null,
  principal_name text not null,
  city text not null,
  mobile text not null,
  email text not null,
  message text not null default '',
  logo_url text not null default '',
  status text not null default 'pending',
  school_id text,
  created_at timestamptz not null default now()
);
create index if not exists school_requests_status_idx on school_requests (status, created_at desc);
