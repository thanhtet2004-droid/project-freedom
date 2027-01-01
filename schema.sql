create table public.names (
  name text primary key,
  public_key text not null,
  version bigint not null,
  record jsonb not null
);
alter table public.names enable row level security;
