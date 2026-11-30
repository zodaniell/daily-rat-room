create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  chosen text := left(btrim(coalesce(
    nullif(btrim(new.raw_user_meta_data ->> 'display_name'), ''),
    nullif(btrim(new.raw_user_meta_data ->> 'full_name'), ''),
    split_part(new.email, '@', 1)
  )), 24);
begin
  insert into public.profiles (id, email, display_name, avatar_url)
  values (new.id, lower(new.email), coalesce(nullif(chosen, ''), 'Rat'), new.raw_user_meta_data ->> 'avatar_url');
  return new;
end;
$$;
