alter table public.profiles add column outfit jsonb not null default '{}'::jsonb;

create table public.shop_items (
  id text primary key,
  slot text not null check (slot in ('fur', 'hat', 'face', 'neck', 'back')),
  name text not null,
  price integer not null check (price >= 0),
  sort integer not null default 0
);
alter table public.shop_items enable row level security;
create policy "anyone signed in can read the catalog" on public.shop_items for select to authenticated using (true);

create table public.inventory (
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id text not null references public.shop_items (id),
  bought_at timestamptz not null default now(),
  primary key (user_id, item_id)
);
alter table public.inventory enable row level security;
create policy "read own inventory" on public.inventory for select using (user_id = auth.uid());

revoke all on public.shop_items, public.inventory from anon, authenticated;
grant select on public.shop_items, public.inventory to authenticated;

insert into public.shop_items (id, slot, name, price, sort) values
  ('fur_lilac', 'fur', 'Lilac', 0, 1),
  ('fur_snow', 'fur', 'Snow', 60, 2),
  ('fur_cocoa', 'fur', 'Cocoa', 60, 3),
  ('fur_peach', 'fur', 'Peach', 90, 4),
  ('fur_midnight', 'fur', 'Midnight', 120, 5),
  ('hat_party', 'hat', 'Party hat', 80, 10),
  ('hat_chef', 'hat', 'Chef hat', 120, 11),
  ('hat_top', 'hat', 'Top hat', 150, 12),
  ('hat_pirate', 'hat', 'Tricorn', 200, 13),
  ('hat_wizard', 'hat', 'Wizard hat', 220, 14),
  ('hat_crown', 'hat', 'Crown', 400, 15),
  ('face_round', 'face', 'Round glasses', 100, 20),
  ('face_sun', 'face', 'Sunglasses', 150, 21),
  ('face_monocle', 'face', 'Monocle', 180, 22),
  ('neck_bow', 'neck', 'Bow tie', 90, 30),
  ('neck_scarf', 'neck', 'Scarf', 130, 31),
  ('back_cape', 'back', 'Cape', 220, 40),
  ('back_pack', 'back', 'Backpack', 160, 41);

create function public.buy_item(p_item text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  it public.shop_items;
  prof public.profiles;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  select * into it from public.shop_items where id = p_item;
  if not found then
    raise exception 'unknown item';
  end if;
  select * into prof from public.profiles where id = uid for update;
  if not found then
    raise exception 'no profile';
  end if;
  if it.price = 0 or exists (select 1 from public.inventory where user_id = uid and item_id = it.id) then
    raise exception 'already owned';
  end if;
  if prof.coins < it.price then
    raise exception 'not enough coins';
  end if;
  insert into public.inventory (user_id, item_id) values (uid, it.id);
  update public.profiles set coins = coins - it.price where id = uid returning * into prof;
  return jsonb_build_object('coins', prof.coins, 'item', it.id);
end;
$$;

create function public.equip_item(p_slot text, p_item text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  it public.shop_items;
  prof public.profiles;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  if p_slot is null or p_slot not in ('fur', 'hat', 'face', 'neck', 'back') then
    raise exception 'unknown slot';
  end if;
  select * into prof from public.profiles where id = uid for update;
  if not found then
    raise exception 'no profile';
  end if;
  if p_item is null then
    update public.profiles set outfit = outfit - p_slot where id = uid returning * into prof;
    return prof.outfit;
  end if;
  select * into it from public.shop_items where id = p_item;
  if not found then
    raise exception 'unknown item';
  end if;
  if it.slot <> p_slot then
    raise exception 'wrong slot';
  end if;
  if it.price > 0 and not exists (select 1 from public.inventory where user_id = uid and item_id = it.id) then
    raise exception 'not owned';
  end if;
  update public.profiles set outfit = jsonb_set(outfit, array[p_slot], to_jsonb(p_item)) where id = uid returning * into prof;
  return prof.outfit;
end;
$$;

revoke all on function public.buy_item(text) from public, anon;
revoke all on function public.equip_item(text, text) from public, anon;
grant execute on function public.buy_item(text) to authenticated;
grant execute on function public.equip_item(text, text) to authenticated;
