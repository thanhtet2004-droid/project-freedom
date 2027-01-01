create table public.names (
  name text primary key,
  public_key text not null,
  version bigint not null,
  record jsonb not null
);
alter table public.names enable row level security;

grant usage on schema public to service_role;
grant select, insert, update on public.names to service_role;
