create table public.allowed_emails (
  email text primary key,
  note text,
  added_at timestamptz not null default now(),
  constraint allowed_emails_lowercase check (email = lower(email))
);
alter table public.allowed_emails enable row level security;

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  display_name text not null,
  avatar_url text,
  coins integer not null default 0 check (coins >= 0),
  streak integer not null default 0,
  longest_streak integer not null default 0,
  total_escapes integer not null default 0,
  best_time numeric(8, 1),
  last_played date,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "read own profile" on public.profiles for select using (id = auth.uid());

create table public.runs (
  user_id uuid not null references auth.users (id) on delete cascade,
  play_date date not null,
  time_seconds numeric(8, 1) not null check (time_seconds between 5 and 7200),
  hint_used boolean not null default false,
  coins_earned integer not null check (coins_earned >= 0),
  created_at timestamptz not null default now(),
  primary key (user_id, play_date)
);
alter table public.runs enable row level security;
create policy "read own runs" on public.runs for select using (user_id = auth.uid());

create function public.enforce_invite() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.email is null or not exists (
    select 1 from public.allowed_emails where email = lower(new.email)
  ) then
    raise exception 'This email is not on the invite list.';
  end if;
  return new;
end;
$$;

create trigger enforce_invite_before_insert
  before insert on auth.users
  for each row execute function public.enforce_invite();

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, display_name, avatar_url)
  values (
    new.id,
    lower(new.email),
    coalesce(nullif(new.raw_user_meta_data ->> 'full_name', ''), split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.submit_run(p_date date, p_time numeric, p_hint boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  prof public.profiles;
  t numeric(8, 1);
  new_streak integer;
  speed_bonus integer;
  earned integer;
  new_best boolean;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  if p_date is null or p_time is null or p_hint is null then
    raise exception 'missing fields';
  end if;
  if p_date < current_date - 2 or p_date > current_date + 1 then
    raise exception 'date out of range';
  end if;
  if p_time < 5 or p_time > 7200 then
    raise exception 'implausible time';
  end if;
  t := round(p_time, 1);

  select * into prof from public.profiles where id = uid for update;
  if not found then
    raise exception 'no profile';
  end if;

  if exists (select 1 from public.runs where user_id = uid and play_date = p_date) then
    return jsonb_build_object(
      'already', true, 'coins_earned', 0, 'coins', prof.coins, 'streak', prof.streak,
      'longest_streak', prof.longest_streak, 'total_escapes', prof.total_escapes,
      'best_time', prof.best_time, 'is_new_best', false
    );
  end if;

  with days as (
    select play_date from public.runs where user_id = uid
    union
    select p_date
  ),
  grouped as (
    select play_date, play_date - (row_number() over (order by play_date))::integer as grp from days
  )
  select count(*) into new_streak
  from grouped
  where grp = (select grp from grouped order by play_date desc limit 1);

  speed_bonus := round(25 * (1 - least(t, 150) / 150.0));
  earned := 50 + (case when p_hint then 0 else 25 end) + speed_bonus + least(new_streak, 7) * 5;
  new_best := prof.best_time is null or t < prof.best_time;

  insert into public.runs (user_id, play_date, time_seconds, hint_used, coins_earned)
  values (uid, p_date, t, p_hint, earned);

  update public.profiles set
    coins = coins + earned,
    streak = new_streak,
    longest_streak = greatest(longest_streak, new_streak),
    total_escapes = total_escapes + 1,
    best_time = case when new_best then t else best_time end,
    last_played = greatest(coalesce(last_played, p_date), p_date)
  where id = uid
  returning * into prof;

  return jsonb_build_object(
    'already', false, 'coins_earned', earned, 'coins', prof.coins, 'streak', prof.streak,
    'longest_streak', prof.longest_streak, 'total_escapes', prof.total_escapes,
    'best_time', prof.best_time, 'is_new_best', new_best
  );
end;
$$;

revoke all on function public.submit_run(date, numeric, boolean) from public, anon;
grant execute on function public.submit_run(date, numeric, boolean) to authenticated;
