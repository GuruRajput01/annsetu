-- 0002: multi-restaurant tenancy. One row in `restaurants` = one customer of the SaaS.
-- Every business table below carries restaurant_id; Row Level Security (0008) enforces isolation.

create table public.restaurants (
  id         uuid primary key default gen_random_uuid(),
  slug       text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  name       text not null check (char_length(name) between 2 and 120),
  currency   char(3) not null default 'INR',
  timezone   text not null default 'Asia/Kolkata',
  is_active  boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger restaurants_touch before update on public.restaurants
  for each row execute function public.touch_updated_at();

-- The slug is printed inside QR codes, so changing it would break every printed QR.
create function public.restaurants_slug_immutable() returns trigger
language plpgsql as $$
begin
  if new.slug is distinct from old.slug then
    raise exception 'Restaurant slug cannot be changed (it is printed in QR codes)' using errcode = '23514';
  end if;
  return new;
end $$;
create trigger restaurants_slug_lock before update on public.restaurants
  for each row execute function public.restaurants_slug_immutable();

-- Operational settings, editable by owner/manager from the dashboard.
create table public.restaurant_settings (
  restaurant_id    uuid primary key references public.restaurants(id) on delete cascade,
  payment_mode     public.payment_mode not null default 'pay_at_counter',  -- dine-in default: pay at counter
  accepting_orders boolean not null default true,
  updated_at       timestamptz not null default now()
);
create trigger restaurant_settings_touch before update on public.restaurant_settings
  for each row execute function public.touch_updated_at();

-- Which staff user works for which restaurant, and in what role.
create table public.memberships (
  user_id       uuid not null references auth.users(id) on delete cascade,
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  role          public.member_role not null,
  created_at    timestamptz not null default now(),
  primary key (user_id, restaurant_id)
);
create index memberships_restaurant_idx on public.memberships (restaurant_id);

-- Is the logged-in user a member of this restaurant (optionally with one of the given roles)?
-- SECURITY DEFINER so policies can call it without being blocked by RLS on memberships itself.
create function public.is_member(rid uuid, roles public.member_role[] default null)
returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.memberships m
    where m.user_id = auth.uid()
      and m.restaurant_id = rid
      and (roles is null or m.role = any (roles))
  )
$$;
revoke all on function public.is_member(uuid, public.member_role[]) from public;
grant execute on function public.is_member(uuid, public.member_role[]) to authenticated, service_role;

-- A restaurant must never be left without an owner.
create function public.memberships_keep_an_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'owner' and (tg_op = 'DELETE' or new.role <> 'owner') then
    -- If the restaurant itself is being deleted, allow the cascade.
    if exists (select 1 from public.restaurants r where r.id = old.restaurant_id)
       and not exists (select 1 from public.memberships m
                       where m.restaurant_id = old.restaurant_id and m.role = 'owner' and m.user_id <> old.user_id) then
      raise exception 'A restaurant must keep at least one owner' using errcode = '23514';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger memberships_keep_owner before update or delete on public.memberships
  for each row execute function public.memberships_keep_an_owner();
