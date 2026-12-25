-- Super admin switch for absent parent calls. Off until they turn it on.

create table if not exists voice_switch (
  id text primary key,
  enabled boolean not null default false,
  paused_until date,
  file_id text not null default ''
);

insert into voice_switch (id, enabled)
values ('default', false)
on conflict (id) do nothing;
