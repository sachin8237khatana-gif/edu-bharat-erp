-- Driver phones post a bus position. The library can name an author.

create table if not exists bus_pings (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  route_id text not null references bus_routes (id) on delete cascade,
  driver_user_id text not null,
  lat double precision not null,
  lng double precision not null,
  accuracy_m integer not null default 0,
  recorded_at timestamptz not null default now()
);
create index if not exists bus_pings_route_idx on bus_pings (route_id, recorded_at desc);

alter table library_books add column if not exists author text not null default '';
