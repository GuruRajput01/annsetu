-- 0008: Row Level Security, privileges and realtime.
-- Three layers protect every table:
--   1. GRANTs      : which roles may touch the table or even specific columns at all.
--   2. RLS policies: which ROWS those roles may see or change (restaurant isolation).
--   3. Triggers    : business rules (see orders_guard, invoices_immutable).
-- Roles: "anon" = guests/QR visitors, "authenticated" = logged-in staff, "service_role" = our server code.

-- Start from zero. Supabase grants broad default privileges; we remove them and add back only what is needed.
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- ---------------------------------------------------------------- enable RLS everywhere
alter table public.restaurants              enable row level security;
alter table public.restaurant_settings      enable row level security;
alter table public.restaurant_tax_settings  enable row level security;
alter table public.memberships              enable row level security;
alter table public.gst_state_codes          enable row level security;
alter table public.tax_rates                enable row level security;
alter table public.categories               enable row level security;
alter table public.menu_items               enable row level security;
alter table public.dining_tables            enable row level security;
alter table public.inventory_items          enable row level security;
alter table public.recipe_items             enable row level security;
alter table public.order_counters           enable row level security;
alter table public.orders                   enable row level security;
alter table public.order_items              enable row level security;
alter table public.payments                 enable row level security;
alter table public.reviews                  enable row level security;
alter table public.invoice_sequences        enable row level security;
alter table public.invoices                 enable row level security;
-- order_counters and invoice_sequences get NO policies and NO grants: only triggers/functions touch them.

-- ---------------------------------------------------------------- public (guest) reads
grant select on public.restaurants, public.categories, public.menu_items,
                public.gst_state_codes, public.reviews to anon, authenticated;

create policy restaurants_public_read on public.restaurants for select to anon, authenticated
  using (is_active);
create policy categories_public_read on public.categories for select to anon, authenticated
  using (exists (select 1 from public.restaurants r where r.id = restaurant_id and r.is_active));
-- Unavailable items stay visible so the menu can show "Sold out".
create policy menu_items_public_read on public.menu_items for select to anon, authenticated
  using (exists (select 1 from public.restaurants r where r.id = restaurant_id and r.is_active));
create policy state_codes_read on public.gst_state_codes for select to anon, authenticated using (true);
create policy reviews_public_read on public.reviews for select to anon, authenticated
  using (not is_hidden and exists (select 1 from public.restaurants r where r.id = restaurant_id and r.is_active));

-- ---------------------------------------------------------------- staff reads
grant select on public.restaurant_settings, public.restaurant_tax_settings, public.memberships,
                public.tax_rates, public.dining_tables, public.inventory_items, public.recipe_items,
                public.orders, public.order_items, public.payments, public.invoices
  to authenticated;

create policy restaurants_staff_read on public.restaurants for select to authenticated
  using (public.is_member(id));
create policy settings_staff_read on public.restaurant_settings for select to authenticated
  using (public.is_member(restaurant_id));
create policy tax_settings_mgr_read on public.restaurant_tax_settings for select to authenticated
  using (public.is_member(restaurant_id, array['owner','manager']::public.member_role[]));
create policy tax_rates_mgr_read on public.tax_rates for select to authenticated
  using (public.is_member(restaurant_id, array['owner','manager']::public.member_role[]));
create policy categories_staff_read on public.categories for select to authenticated
  using (public.is_member(restaurant_id));
create policy menu_items_staff_read on public.menu_items for select to authenticated
  using (public.is_member(restaurant_id));
create policy tables_staff_read on public.dining_tables for select to authenticated
  using (public.is_member(restaurant_id));
create policy inventory_staff_read on public.inventory_items for select to authenticated
  using (public.is_member(restaurant_id));
create policy recipes_staff_read on public.recipe_items for select to authenticated
  using (public.is_member(restaurant_id));
create policy orders_staff_read on public.orders for select to authenticated
  using (public.is_member(restaurant_id));
create policy order_items_staff_read on public.order_items for select to authenticated
  using (public.is_member(restaurant_id));
create policy payments_mgr_read on public.payments for select to authenticated
  using (public.is_member(restaurant_id, array['owner','manager']::public.member_role[]));
create policy invoices_front_read on public.invoices for select to authenticated
  using (public.is_member(restaurant_id, array['owner','manager','waiter']::public.member_role[]));
create policy reviews_mgr_read on public.reviews for select to authenticated
  using (public.is_member(restaurant_id, array['owner','manager']::public.member_role[]));
-- Members see their own membership; owners see the whole team.
create policy memberships_read on public.memberships for select to authenticated
  using (user_id = auth.uid() or public.is_member(restaurant_id, array['owner']::public.member_role[]));

-- ---------------------------------------------------------------- owner/manager writes (menu, tables, stock)
grant insert, update, delete on public.categories, public.menu_items, public.inventory_items, public.recipe_items to authenticated;
grant insert (restaurant_id, label, active) on public.dining_tables to authenticated;
grant update (label, active) on public.dining_tables to authenticated;
grant delete on public.dining_tables to authenticated;
-- qr_token is intentionally NOT writable: use rotate_table_token().

do $$
declare t text;
begin
  foreach t in array array['categories','menu_items','inventory_items','recipe_items','dining_tables'] loop
    execute format($f$create policy %1$I_mgr_insert on public.%1$I for insert to authenticated
      with check (public.is_member(restaurant_id, array['owner','manager']::public.member_role[]))$f$, t);
    execute format($f$create policy %1$I_mgr_update on public.%1$I for update to authenticated
      using (public.is_member(restaurant_id, array['owner','manager']::public.member_role[]))
      with check (public.is_member(restaurant_id, array['owner','manager']::public.member_role[]))$f$, t);
    execute format($f$create policy %1$I_mgr_delete on public.%1$I for delete to authenticated
      using (public.is_member(restaurant_id, array['owner','manager']::public.member_role[]))$f$, t);
  end loop;
end $$;

-- ---------------------------------------------------------------- settings
grant update (name, is_active) on public.restaurants to authenticated;
create policy restaurants_owner_update on public.restaurants for update to authenticated
  using (public.is_member(id, array['owner']::public.member_role[]))
  with check (public.is_member(id, array['owner']::public.member_role[]));

-- Payment mode (pay at counter / online / both) is configurable by owner and manager.
grant update (payment_mode, accepting_orders) on public.restaurant_settings to authenticated;
create policy settings_mgr_update on public.restaurant_settings for update to authenticated
  using (public.is_member(restaurant_id, array['owner','manager']::public.member_role[]))
  with check (public.is_member(restaurant_id, array['owner','manager']::public.member_role[]));

-- GST settings and rates: owner only (they carry legal identity and tax decisions).
grant update (tax_scheme, gstin, legal_name, trade_name, address_line, city, pincode, state_code, fssai_license,
              prices_include_tax, default_tax_rate_id, round_total_to_rupee, invoice_prefix, invoice_footer)
  on public.restaurant_tax_settings to authenticated;
create policy tax_settings_owner_update on public.restaurant_tax_settings for update to authenticated
  using (public.is_member(restaurant_id, array['owner']::public.member_role[]))
  with check (public.is_member(restaurant_id, array['owner']::public.member_role[]));

grant insert, update, delete on public.tax_rates to authenticated;
create policy tax_rates_owner_insert on public.tax_rates for insert to authenticated
  with check (public.is_member(restaurant_id, array['owner']::public.member_role[]));
create policy tax_rates_owner_update on public.tax_rates for update to authenticated
  using (public.is_member(restaurant_id, array['owner']::public.member_role[]))
  with check (public.is_member(restaurant_id, array['owner']::public.member_role[]));
create policy tax_rates_owner_delete on public.tax_rates for delete to authenticated
  using (public.is_member(restaurant_id, array['owner']::public.member_role[]));

-- Team management: owner only.
grant insert, delete on public.memberships to authenticated;
grant update (role) on public.memberships to authenticated;
create policy memberships_owner_insert on public.memberships for insert to authenticated
  with check (public.is_member(restaurant_id, array['owner']::public.member_role[]));
create policy memberships_owner_update on public.memberships for update to authenticated
  using (public.is_member(restaurant_id, array['owner']::public.member_role[]))
  with check (public.is_member(restaurant_id, array['owner']::public.member_role[]));
create policy memberships_owner_delete on public.memberships for delete to authenticated
  using (public.is_member(restaurant_id, array['owner']::public.member_role[]));

-- ---------------------------------------------------------------- orders: staff may only advance status / mark counter payment
grant update (status, pay_status) on public.orders to authenticated;
create policy orders_staff_update on public.orders for update to authenticated
  using (public.is_member(restaurant_id))
  with check (public.is_member(restaurant_id));
-- No INSERT or DELETE grant on orders, order_items, payments, invoices: server code only.

-- ---------------------------------------------------------------- reviews: owner/manager reply or hide
grant update (reply, replied_at, is_hidden) on public.reviews to authenticated;
create policy reviews_mgr_update on public.reviews for update to authenticated
  using (public.is_member(restaurant_id, array['owner','manager']::public.member_role[]))
  with check (public.is_member(restaurant_id, array['owner','manager']::public.member_role[]));

-- ---------------------------------------------------------------- future tables must opt in explicitly
alter default privileges in schema public revoke all on tables from anon, authenticated;

-- ---------------------------------------------------------------- realtime (kitchen board)
-- Realtime respects RLS, so staff only receive orders of restaurants they belong to.
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.orders;
  end if;
end $$;
