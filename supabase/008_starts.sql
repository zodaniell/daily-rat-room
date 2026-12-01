create table public.starts (
  user_id uuid not null references auth.users (id) on delete cascade,
  play_date date not null,
  started_at timestamptz not null default now(),
  primary key (user_id, play_date)
);
alter table public.starts enable row level security;
create policy "read own starts" on public.starts for select using (user_id = auth.uid());

revoke all on public.starts from anon, authenticated;
grant select on public.starts to authenticated;
grant select on public.starts to service_role;

create function public.record_start(p_date date) returns void
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  if p_date is null or p_date < current_date - 2 or p_date > current_date + 1 then
    raise exception 'date out of range';
  end if;
  insert into public.starts (user_id, play_date) values (uid, p_date) on conflict do nothing;
end;
$$;

revoke all on function public.record_start(date) from public, anon;
grant execute on function public.record_start(date) to authenticated;

create or replace function public.hubspot_sync_from_start() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.queue_hubspot_sync(new.user_id);
  return null;
end;
$$;
revoke all on function public.hubspot_sync_from_start() from public, anon, authenticated;

create trigger hubspot_sync_starts
  after insert on public.starts
  for each row execute function public.hubspot_sync_from_start();
