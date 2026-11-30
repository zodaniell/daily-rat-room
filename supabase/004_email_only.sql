create or replace function public.enforce_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  addr text := lower(new.email);
  provider text := coalesce(new.raw_app_meta_data ->> 'provider', 'email');
begin
  if addr is null or addr !~ '^[^@\s]+@[^@\s]+$' then
    raise exception 'This email is not on the invite list.';
  end if;
  if provider <> 'email' then
    raise exception 'Only email sign-in is allowed.';
  end if;
  if exists (select 1 from public.allowed_emails where email = addr)
     or exists (select 1 from public.allowed_domains where domain = split_part(addr, '@', 2)) then
    return new;
  end if;
  raise exception 'This email is not on the invite list.';
end;
$$;
