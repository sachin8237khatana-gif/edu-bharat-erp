-- Browser push tokens. One token is one signed-in phone. No Firebase secret is stored here.

create table if not exists push_tokens (
  token text primary key,
  user_id text not null,
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user_idx on push_tokens (user_id);
