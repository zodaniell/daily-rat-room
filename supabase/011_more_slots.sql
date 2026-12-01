alter table public.shop_items drop constraint if exists shop_items_slot_check;
alter table public.shop_items add constraint shop_items_slot_check
  check (slot in ('fur', 'hat', 'face', 'neck', 'back', 'feet', 'jewelry'));

create or replace function public.equip_item(p_slot text, p_item text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  it public.shop_items;
  prof public.profiles;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  if p_slot is null or p_slot not in ('fur', 'hat', 'face', 'neck', 'back', 'feet', 'jewelry') then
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

revoke all on function public.equip_item(text, text) from public, anon;
grant execute on function public.equip_item(text, text) to authenticated;

insert into public.shop_items (id, slot, name, price, sort) values
  ('feet_slippers', 'feet', 'Fuzzy slippers', 70, 50),
  ('feet_rain', 'feet', 'Rain boots', 100, 51),
  ('feet_sneakers', 'feet', 'Sneakers', 140, 52),
  ('feet_wellies', 'feet', 'Duck wellies', 160, 53),
  ('feet_hiking', 'feet', 'Hiking boots', 220, 54),
  ('feet_cowboy', 'feet', 'Cowboy boots', 280, 55),
  ('feet_skates', 'feet', 'Roller skates', 450, 56),
  ('feet_moon', 'feet', 'Moon boots', 600, 57),
  ('jewelry_stud', 'jewelry', 'Gold studs', 60, 60),
  ('jewelry_friendship', 'jewelry', 'Friendship bracelet', 70, 61),
  ('jewelry_tailring', 'jewelry', 'Tail ring', 100, 62),
  ('jewelry_hoops', 'jewelry', 'Hoop earrings', 140, 63),
  ('jewelry_anklet', 'jewelry', 'Anklet', 180, 64),
  ('jewelry_bracelet', 'jewelry', 'Gold bangle', 240, 65),
  ('jewelry_chain', 'jewelry', 'Tiny chain', 380, 66),
  ('jewelry_gem', 'jewelry', 'Gem ear clips', 500, 67)
on conflict (id) do nothing;
