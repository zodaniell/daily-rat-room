create or replace function public.enforce_invite() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  addr text := lower(new.email);
  provider text := coalesce(new.raw_app_meta_data ->> 'provider', 'email');
begin
  if addr is null or addr !~ '^[^@\s]+@[^@\s]+$' then
    raise exception 'Please use a valid email address.';
  end if;
  if provider <> 'email' then
    raise exception 'Only email sign-in is allowed.';
  end if;
  return new;
end;
$$;
