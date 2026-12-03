-- 0004: menu, tables and inventory.
-- Pattern: "unique (id, restaurant_id)" + composite foreign keys, so the DATABASE itself refuses to link
-- rows from different restaurants (e.g. a menu item pointing at another restaurant's tax rate).

create table public.categories (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 80),
  sort_order    integer not null default 0,
  created_at    timestamptz not null default now(),
  unique (id, restaurant_id),
  unique (restaurant_id, name)
);

create table public.menu_items (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  category_id   uuid,
  tax_rate_id   uuid,                                  -- NULL = use the restaurant's default rate
  name          text not null check (char_length(name) between 1 and 120),
  description   text check (char_length(description) <= 600),
  image_url     text,
  price_paise   integer not null check (price_paise >= 0 and price_paise <= 10000000),
  hsn_sac_code  text check (hsn_sac_code ~ '^[0-9]{4,8}$'),
  is_veg        boolean not null default true,
  available     boolean not null default true,
  tags          text[] not null default '{}',
  sort_order    integer not null default 0,
  search        tsvector generated always as (
                  to_tsvector('simple', coalesce(name, '') || ' ' || coalesce(description, ''))) stored,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (id, restaurant_id),
  foreign key (category_id, restaurant_id) references public.categories (id, restaurant_id)
    on delete set null (category_id),
  foreign key (tax_rate_id, restaurant_id) references public.tax_rates (id, restaurant_id)
    on delete restrict
);
create index menu_items_restaurant_idx on public.menu_items (restaurant_id, category_id);
create index menu_items_search_idx on public.menu_items using gin (search);
create trigger menu_items_touch before update on public.menu_items
  for each row execute function public.touch_updated_at();

-- One row per physical table. qr_token is the secret inside the QR code.
create table public.dining_tables (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  label         text not null check (char_length(label) between 1 and 30),
  qr_token      text not null unique default public.new_token(),
  active        boolean not null default true,
  created_at    timestamptz not null default now(),
  unique (id, restaurant_id),
  unique (restaurant_id, label)
);

create table public.inventory_items (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 120),
  unit          text not null check (char_length(unit) between 1 and 20),
  stock         numeric(12,3) not null default 0,
  low_stock_at  numeric(12,3) not null default 0,
  updated_at    timestamptz not null default now(),
  unique (id, restaurant_id),
  unique (restaurant_id, name)
);
create trigger inventory_items_touch before update on public.inventory_items
  for each row execute function public.touch_updated_at();

-- How much of each ingredient one portion of a menu item consumes.
create table public.recipe_items (
  menu_item_id      uuid not null,
  inventory_item_id uuid not null,
  restaurant_id     uuid not null references public.restaurants(id) on delete cascade,
  qty               numeric(12,3) not null check (qty > 0),
  primary key (menu_item_id, inventory_item_id),
  foreign key (menu_item_id, restaurant_id) references public.menu_items (id, restaurant_id) on delete cascade,
  foreign key (inventory_item_id, restaurant_id) references public.inventory_items (id, restaurant_id) on delete cascade
);
