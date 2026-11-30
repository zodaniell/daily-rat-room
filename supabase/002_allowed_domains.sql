create table public.allowed_domains (
  domain text primary key,
  note text,
  added_at timestamptz not null default now(),
  constraint allowed_domains_lowercase check (domain = lower(domain))
);
alter table public.allowed_domains enable row level security;

insert into public.allowed_domains (domain, note) values ('hubspot.com', 'HubSpot staff');

create or replace function public.enforce_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  addr text := lower(new.email);
  provider text := coalesce(new.raw_app_meta_data ->> 'provider', 'google');
begin
  if addr is null or addr !~ '^[^@\s]+@[^@\s]+$' then
    raise exception 'This email is not on the invite list.';
  end if;
  if provider <> 'google' then
    raise exception 'Only Google sign-in is allowed.';
  end if;
  if exists (select 1 from public.allowed_emails where email = addr)
     or exists (select 1 from public.allowed_domains where domain = split_part(addr, '@', 2)) then
    return new;
  end if;
  raise exception 'This email is not on the invite list.';
end;
$$;
