-- Organization identity. Existing rows get a code. No student data is copied.

alter table schools add column if not exists org_code text;
alter table schools add column if not exists slug text;
alter table schools add column if not exists logo_url text not null default '';
alter table schools add column if not exists primary_color text not null default '#145A41';
alter table schools add column if not exists app_display_name text not null default '';
alter table schools add column if not exists whatsapp_enabled boolean not null default false;
alter table schools add column if not exists sms_enabled boolean not null default false;

alter table profiles add column if not exists phone text not null default '';
alter table profiles add column if not exists phone_verified_at timestamptz;

alter table staff add column if not exists login_id text;

create table if not exists phone_otp_codes (
  id text primary key,
  school_id text not null references schools (id) on delete cascade,
  phone text not null,
  purpose text not null,
  otp_hash text not null,
  expires_at timestamptz not null,
  attempts integer not null default 0,
  used_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists phone_otp_phone_idx on phone_otp_codes (school_id, phone, created_at desc);

create table if not exists platform_integrations (
  id text primary key,
  provider_type text not null,
  provider_name text not null,
  secret_cipher text not null default '',
  config_json text not null default '{}',
  template_name text not null default '',
  is_active boolean not null default false,
  updated_at timestamptz not null default now()
);

do $$
declare
  row record;
  candidate text;
  tries integer;
begin
  for row in select id, name from schools where org_code is null or slug is null or app_display_name = '' loop
    if (select org_code from schools where id = row.id) is null then
      tries := 0;
      loop
        candidate := lpad((floor(random() * 1000000))::int::text, 6, '0');
        exit when not exists (select 1 from schools where org_code = candidate);
        tries := tries + 1;
        exit when tries > 30;
      end loop;
      update schools set org_code = candidate where id = row.id and org_code is null;
    end if;
    update schools
      set slug = coalesce(slug, 'campus-' || substr(replace(id, '-', ''), 1, 8)),
          app_display_name = case when app_display_name = '' then name else app_display_name end
      where id = row.id;
  end loop;
end $$;

create unique index if not exists schools_org_code_idx on schools (org_code);
create unique index if not exists schools_slug_idx on schools (slug);
create unique index if not exists staff_login_school_idx on staff (school_id, login_id);
