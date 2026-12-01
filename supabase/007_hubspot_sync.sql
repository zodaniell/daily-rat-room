create extension if not exists pg_net with schema extensions;

grant select on public.profiles, public.runs, public.inventory to service_role;

create or replace function public.queue_hubspot_sync(p_user uuid) returns void
language plpgsql security definer set search_path = public, extensions, vault as $$
declare
  fn_url text;
  fn_secret text;
begin
  select decrypted_secret into fn_url from vault.decrypted_secrets where name = 'hubspot_sync_url';
  select decrypted_secret into fn_secret from vault.decrypted_secrets where name = 'hubspot_sync_secret';
  if fn_url is null or fn_secret is null then
    return;
  end if;
  perform net.http_post(
    url := fn_url,
    body := jsonb_build_object('user_id', p_user),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', fn_secret)
  );
exception when others then
  raise warning 'hubspot sync not queued: %', sqlerrm;
end;
$$;
revoke all on function public.queue_hubspot_sync(uuid) from public, anon, authenticated;

create or replace function public.hubspot_sync_from_auth() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email_confirmed_at is not null then
    perform public.queue_hubspot_sync(new.id);
  end if;
  return null;
end;
$$;

create or replace function public.hubspot_sync_from_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.queue_hubspot_sync(new.id);
  return null;
end;
$$;

create or replace function public.hubspot_sync_from_inventory() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.queue_hubspot_sync(new.user_id);
  return null;
end;
$$;

revoke all on function public.hubspot_sync_from_auth(), public.hubspot_sync_from_profile(), public.hubspot_sync_from_inventory() from public, anon, authenticated;

create trigger hubspot_sync_auth_users
  after insert or update of email_confirmed_at, last_sign_in_at on auth.users
  for each row execute function public.hubspot_sync_from_auth();

create trigger hubspot_sync_profiles
  after update on public.profiles
  for each row execute function public.hubspot_sync_from_profile();

create trigger hubspot_sync_inventory
  after insert on public.inventory
  for each row execute function public.hubspot_sync_from_inventory();
