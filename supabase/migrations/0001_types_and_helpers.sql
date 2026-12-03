-- 0001: shared enums and tiny helper functions.
-- Requires PostgreSQL 15+ (Supabase default) because later migrations use
-- "ON DELETE SET NULL (column)" on composite foreign keys.

create type public.member_role    as enum ('owner', 'manager', 'kitchen', 'waiter');
create type public.order_status   as enum ('pending_payment', 'placed', 'accepted', 'preparing', 'ready', 'served', 'cancelled');
create type public.pay_status     as enum ('unpaid', 'paid', 'failed', 'refunded');
create type public.payment_mode   as enum ('pay_at_counter', 'pay_online', 'both');  -- restaurant-level setting
create type public.payment_method as enum ('counter', 'online');                      -- what one order actually uses
create type public.tax_scheme     as enum ('regular', 'composition', 'unregistered');
create type public.invoice_kind   as enum ('tax_invoice', 'bill_of_supply');
create type public.supply_type    as enum ('intra', 'inter');

-- Random, unguessable token (122 bits of randomness) used for QR codes and order tracking links.
create function public.new_token() returns text
language sql volatile
as $$ select replace(gen_random_uuid()::text, '-', '') $$;

-- Keeps updated_at honest without relying on the app.
create function public.touch_updated_at() returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end $$;
