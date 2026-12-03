-- 0005: orders, order lines, payments, reviews.
-- Guests never write these tables directly. The server (service role) creates orders after
-- re-pricing every item from the database. Staff can only move status forward (see orders_guard).

-- Per-restaurant, per-day counter that gives each order a short number ("Order #17").
create table public.order_counters (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  order_date    date not null,
  last_no       integer not null default 0,
  primary key (restaurant_id, order_date)
);

create table public.orders (
  id                 uuid primary key default gen_random_uuid(),
  restaurant_id      uuid not null references public.restaurants(id),   -- no cascade: financial records are kept
  table_id           uuid not null,
  order_date         date not null,       -- assigned by trigger, in the restaurant's timezone
  public_no          integer not null,    -- assigned by trigger
  track_token        text not null unique default public.new_token(),
  status             public.order_status not null default 'placed',
  payment_method     public.payment_method not null default 'counter',
  pay_status         public.pay_status not null default 'unpaid',
  prices_include_tax boolean not null,    -- snapshot of the setting at order time
  supply_type        public.supply_type not null default 'intra',
  taxable_paise      integer not null check (taxable_paise >= 0),
  cgst_paise         integer not null default 0 check (cgst_paise >= 0),
  sgst_paise         integer not null default 0 check (sgst_paise >= 0),
  igst_paise         integer not null default 0 check (igst_paise >= 0),
  tax_paise          integer not null default 0 check (tax_paise >= 0),
  round_off_paise    integer not null default 0,
  total_paise        integer not null check (total_paise >= 0),
  note               text check (char_length(note) <= 300),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (id, restaurant_id),
  unique (restaurant_id, order_date, public_no),
  foreign key (table_id, restaurant_id) references public.dining_tables (id, restaurant_id),
  constraint orders_tax_split  check (tax_paise = cgst_paise + sgst_paise + igst_paise),
  constraint orders_total_math check (total_paise = taxable_paise + tax_paise + round_off_paise)
);
create index orders_board_idx on public.orders (restaurant_id, status, created_at desc);
create index orders_table_idx on public.orders (table_id);

create function public.orders_assign_number() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  tz text;
  d  date;
  n  integer;
begin
  select timezone into tz from public.restaurants where id = new.restaurant_id;
  d := (now() at time zone coalesce(tz, 'Asia/Kolkata'))::date;
  insert into public.order_counters (restaurant_id, order_date, last_no)
  values (new.restaurant_id, d, 1)
  on conflict (restaurant_id, order_date) do update set last_no = public.order_counters.last_no + 1
  returning last_no into n;
  new.order_date := d;
  new.public_no  := n;
  return new;
end $$;
create trigger orders_01_number before insert on public.orders
  for each row execute function public.orders_assign_number();

-- Rules that must hold no matter who updates an order (staff, server, or a future bug).
create function public.orders_guard() returns trigger
language plpgsql set search_path = public as $$
declare
  uid  uuid := auth.uid();   -- NULL for the service role / server code
  edge text;
begin
  -- 1. Identity and money are frozen after creation, for everyone.
  if (new.restaurant_id, new.table_id, new.order_date, new.public_no, new.track_token, new.prices_include_tax,
      new.supply_type, new.taxable_paise, new.cgst_paise, new.sgst_paise, new.igst_paise, new.tax_paise,
      new.round_off_paise, new.total_paise)
     is distinct from
     (old.restaurant_id, old.table_id, old.order_date, old.public_no, old.track_token, old.prices_include_tax,
      old.supply_type, old.taxable_paise, old.cgst_paise, old.sgst_paise, old.igst_paise, old.tax_paise,
      old.round_off_paise, old.total_paise)
  then
    raise exception 'Order identity and amounts cannot be changed' using errcode = '42501';
  end if;

  -- 2. Status can only follow the allowed flow.
  if new.status is distinct from old.status then
    edge := old.status::text || '>' || new.status::text;
    if not (edge = any (array[
      'pending_payment>placed', 'pending_payment>cancelled',
      'placed>accepted',        'placed>cancelled',
      'accepted>preparing',     'accepted>cancelled',
      'preparing>ready',        'preparing>cancelled',
      'ready>served'
    ])) then
      raise exception 'Invalid order status change: % to %', old.status, new.status using errcode = '23514';
    end if;
    if new.status = 'cancelled' and uid is not null
       and not public.is_member(old.restaurant_id, array['owner','manager','waiter']::public.member_role[]) then
      raise exception 'Your role cannot cancel orders' using errcode = '42501';
    end if;
  end if;

  -- 3. Payment changes. Staff (a logged-in user) may only mark COUNTER orders as paid.
  --    Online payments are confirmed by the payment provider webhook via server code only.
  if new.payment_method is distinct from old.payment_method and uid is not null then
    raise exception 'Payment method cannot be changed' using errcode = '42501';
  end if;
  if new.pay_status is distinct from old.pay_status and uid is not null then
    if old.payment_method <> 'counter' then
      raise exception 'Online payments are confirmed by the payment provider only' using errcode = '42501';
    end if;
    if not (old.pay_status = 'unpaid' and new.pay_status = 'paid') then
      raise exception 'Staff can only mark an unpaid order as paid' using errcode = '42501';
    end if;
    if not public.is_member(old.restaurant_id, array['owner','manager','waiter']::public.member_role[]) then
      raise exception 'Your role cannot take payments' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
create trigger orders_02_guard before update on public.orders
  for each row execute function public.orders_guard();
create trigger orders_03_touch before update on public.orders
  for each row execute function public.touch_updated_at();

-- Each line stores a full tax snapshot, so reports and invoices never change if the menu or rates change later.
create table public.order_items (
  id               uuid primary key default gen_random_uuid(),
  order_id         uuid not null,
  restaurant_id    uuid not null references public.restaurants(id),
  menu_item_id     uuid,
  position         smallint not null default 0,
  name_snapshot    text not null,
  hsn_sac_code     text,
  unit_paise       integer not null check (unit_paise >= 0),
  qty              integer not null check (qty between 1 and 100),
  tax_rate_percent numeric(5,2) not null default 0 check (tax_rate_percent between 0 and 100),
  taxable_paise    integer not null check (taxable_paise >= 0),
  cgst_paise       integer not null default 0 check (cgst_paise >= 0),
  sgst_paise       integer not null default 0 check (sgst_paise >= 0),
  igst_paise       integer not null default 0 check (igst_paise >= 0),
  tax_paise        integer not null default 0 check (tax_paise >= 0),
  line_total_paise integer not null check (line_total_paise >= 0),
  foreign key (order_id, restaurant_id) references public.orders (id, restaurant_id) on delete cascade,
  foreign key (menu_item_id, restaurant_id) references public.menu_items (id, restaurant_id)
    on delete set null (menu_item_id),
  constraint order_items_tax_split  check (tax_paise = cgst_paise + sgst_paise + igst_paise),
  constraint order_items_total_math check (line_total_paise = taxable_paise + tax_paise)
);
create index order_items_order_idx on public.order_items (order_id);

create table public.payments (
  id                  uuid primary key default gen_random_uuid(),
  order_id            uuid not null,
  restaurant_id       uuid not null references public.restaurants(id),
  razorpay_order_id   text not null unique,
  razorpay_payment_id text unique,               -- UNIQUE makes webhook processing idempotent
  amount_paise        integer not null check (amount_paise > 0),
  status              public.pay_status not null default 'unpaid',
  raw                 jsonb,
  created_at          timestamptz not null default now(),
  foreign key (order_id, restaurant_id) references public.orders (id, restaurant_id)
);
create index payments_order_idx on public.payments (order_id);

create table public.reviews (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id),
  order_id      uuid not null unique,            -- one review per order
  rating        integer not null check (rating between 1 and 5),
  comment       text check (char_length(comment) <= 1000),
  reply         text check (char_length(reply) <= 1000),
  replied_at    timestamptz,
  is_hidden     boolean not null default false,  -- owner can hide abusive reviews
  created_at    timestamptz not null default now(),
  foreign key (order_id, restaurant_id) references public.orders (id, restaurant_id)
);
create index reviews_restaurant_idx on public.reviews (restaurant_id, created_at desc);
