-- People who ask for a demo on the first page. Only the platform owner reads them.
create table if not exists demo_requests (
  id text primary key,
  name text not null,
  school_name text not null,
  phone text not null,
  city text not null default '',
  students text not null default '',
  message text not null default '',
  status text not null default 'new',
  visitor text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists demo_requests_recent_idx on demo_requests (created_at desc);
