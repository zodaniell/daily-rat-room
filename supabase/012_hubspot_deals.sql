alter table public.shop_items add column hubspot_product_id text;
alter table public.inventory add column price_paid integer check (price_paid >= 0);
alter table public.inventory add column hubspot_deal_id text;

grant select, update on public.shop_items to service_role;
grant select, update on public.inventory to service_role;

create or replace function public.buy_item(p_item text) returns jsonb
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
  insert into public.inventory (user_id, item_id, price_paid) values (uid, it.id, it.price);
  update public.profiles set coins = coins - it.price where id = uid returning * into prof;
  return jsonb_build_object('coins', prof.coins, 'item', it.id);
end;
$$;

revoke all on function public.buy_item(text) from public, anon;
grant execute on function public.buy_item(text) to authenticated;
