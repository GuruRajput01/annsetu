-- Proves restaurants cannot see or change each other's data, and guests (anon) see only the public menu.
-- Run with: npx supabase test db
begin;
select * from no_plan();

-- ---------- fixtures (as superuser) ----------
insert into auth.users (id, email, aud, role) values
  ('11111111-1111-4111-8111-111111111111', 'owner-a@test.local',   'authenticated', 'authenticated'),
  ('22222222-2222-4222-8222-222222222222', 'owner-b@test.local',   'authenticated', 'authenticated'),
  ('33333333-3333-4333-8333-333333333333', 'kitchen-a@test.local', 'authenticated', 'authenticated'),
  ('55555555-5555-4555-8555-555555555555', 'nobody@test.local',    'authenticated', 'authenticated');

insert into public.restaurants (id, slug, name, is_active) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'rest-a', 'Restaurant A', true),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'rest-b', 'Restaurant B', true),
  ('cccccccc-0000-4000-8000-00000000000c', 'rest-c', 'Restaurant C (inactive)', false);
insert into public.restaurant_settings (restaurant_id) values
  ('aaaaaaaa-0000-4000-8000-00000000000a'), ('bbbbbbbb-0000-4000-8000-00000000000b'), ('cccccccc-0000-4000-8000-00000000000c');
insert into public.restaurant_tax_settings (restaurant_id) values
  ('aaaaaaaa-0000-4000-8000-00000000000a'), ('bbbbbbbb-0000-4000-8000-00000000000b');

insert into public.memberships (user_id, restaurant_id, role) values
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-00000000000a', 'owner'),
  ('22222222-2222-4222-8222-222222222222', 'bbbbbbbb-0000-4000-8000-00000000000b', 'owner'),
  ('33333333-3333-4333-8333-333333333333', 'aaaaaaaa-0000-4000-8000-00000000000a', 'kitchen');

insert into public.dining_tables (id, restaurant_id, label, qr_token, active) values
  ('71111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 'T1',   'token-a-table-1',  true),
  ('71111111-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-00000000000a', 'OLD',  'token-a-inactive', false),
  ('72222222-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-00000000000b', 'T1',   'token-b-table-1',  true);

insert into public.categories (id, restaurant_id, name) values
  ('81111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 'Mains A'),
  ('82222222-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-00000000000b', 'Mains B');
insert into public.menu_items (id, restaurant_id, name, price_paise) values
  ('91111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 'Item A', 10000),
  ('92222222-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-00000000000b', 'Item B', 10000),
  ('93333333-0000-4000-8000-000000000001', 'cccccccc-0000-4000-8000-00000000000c', 'Item C (inactive restaurant)', 10000);

insert into public.orders (id, restaurant_id, table_id, prices_include_tax, taxable_paise, cgst_paise, sgst_paise, tax_paise, total_paise) values
  ('a1111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', '71111111-0000-4000-8000-000000000001', false, 1000, 25, 25, 50, 1050),
  ('a2222222-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-00000000000b', '72222222-0000-4000-8000-000000000001', false, 1000, 25, 25, 50, 1050);
insert into public.tax_rates (restaurant_id, name, rate_percent) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'Rate A', 5),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'Rate B', 5);
insert into public.order_items (order_id, restaurant_id, name_snapshot, unit_paise, qty, taxable_paise, cgst_paise, sgst_paise, tax_paise, line_total_paise) values
  ('a1111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 'Item A', 1000, 1, 1000, 25, 25, 50, 1050);
update public.orders set pay_status = 'paid' where id = 'a1111111-0000-4000-8000-000000000001';
select public.issue_invoice('a1111111-0000-4000-8000-000000000001');  -- gives restaurant A one invoice to protect
insert into public.payments (order_id, restaurant_id, razorpay_order_id, amount_paise, status) values
  ('a1111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 'order_test_a', 1050, 'paid');

-- ---------- owner of A ----------
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*) from public.orders), 1::bigint, 'owner A sees only their own order');
select is((select count(*) from public.orders where restaurant_id = 'bbbbbbbb-0000-4000-8000-00000000000b'), 0::bigint, 'owner A cannot see restaurant B orders');
select is((select count(*) from public.dining_tables where restaurant_id = 'bbbbbbbb-0000-4000-8000-00000000000b'), 0::bigint, 'owner A cannot see restaurant B tables (QR tokens)');
select is((select count(*) from public.memberships where restaurant_id = 'bbbbbbbb-0000-4000-8000-00000000000b'), 0::bigint, 'owner A cannot see restaurant B team');
select is((select count(*) from public.restaurant_tax_settings where restaurant_id = 'bbbbbbbb-0000-4000-8000-00000000000b'), 0::bigint, 'owner A cannot see restaurant B GST settings');
select is((select count(*) from public.restaurant_tax_settings), 1::bigint, 'owner A can see own GST settings');
select is((select count(*) from public.payments), 1::bigint, 'owner A can see own payments');
select is((select count(*) from public.invoices), 1::bigint, 'owner A can see own invoices');
select is((select count(*) from public.tax_rates), 1::bigint, 'owner A sees only their own tax rates');

select throws_ok($$insert into public.menu_items (restaurant_id, name, price_paise) values ('bbbbbbbb-0000-4000-8000-00000000000b', 'Injected', 100)$$,
  '42501', null, 'owner A cannot insert a menu item into restaurant B');
update public.menu_items set name = 'Hacked' where id = '92222222-0000-4000-8000-000000000001';
delete from public.categories where id = '82222222-0000-4000-8000-000000000001';
select throws_ok($$insert into public.memberships (user_id, restaurant_id, role) values ('11111111-1111-4111-8111-111111111111', 'bbbbbbbb-0000-4000-8000-00000000000b', 'owner')$$,
  '42501', null, 'owner A cannot make themselves owner of restaurant B');
select throws_ok($$insert into public.orders (restaurant_id, table_id, prices_include_tax, taxable_paise, total_paise) values ('aaaaaaaa-0000-4000-8000-00000000000a', '71111111-0000-4000-8000-000000000001', false, 1, 1)$$,
  '42501', null, 'staff cannot create orders directly (server only)');
select throws_ok($$update public.orders set total_paise = 1 where id = 'a1111111-0000-4000-8000-000000000001'$$,
  '42501', null, 'staff cannot edit order totals');
select throws_ok($$update public.dining_tables set qr_token = 'chosen-by-me' where id = '71111111-0000-4000-8000-000000000001'$$,
  '42501', null, 'qr_token cannot be set directly');
select throws_ok($$select public.rotate_table_token('72222222-0000-4000-8000-000000000001')$$,
  '42501', null, 'owner A cannot rotate restaurant B QR token');
select isnt(public.rotate_table_token('71111111-0000-4000-8000-000000000001'), 'token-a-table-1', 'owner A can rotate own QR token');
select throws_ok($$delete from public.memberships where user_id = '11111111-1111-4111-8111-111111111111'$$,
  '23514', null, 'the last owner cannot be removed');

-- ---------- kitchen staff of A ----------
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
set local role authenticated;

select is((select count(*) from public.orders), 1::bigint, 'kitchen sees their restaurant orders');
select is((select count(*) from public.payments), 0::bigint, 'kitchen cannot see payments');
select is((select count(*) from public.tax_rates), 0::bigint, 'kitchen cannot see tax rates');
select is((select count(*) from public.restaurant_tax_settings), 0::bigint, 'kitchen cannot see GST settings');
select is((select count(*) from public.invoices), 0::bigint, 'kitchen cannot see invoices');
select throws_ok($$insert into public.menu_items (restaurant_id, name, price_paise) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'Sneaky', 100)$$,
  '42501', null, 'kitchen cannot edit the menu');
select throws_ok($$insert into public.memberships (user_id, restaurant_id, role) values ('33333333-3333-4333-8333-333333333333', 'aaaaaaaa-0000-4000-8000-00000000000a', 'owner')$$,
  '42501', null, 'kitchen cannot promote themselves');
update public.memberships set role = 'owner' where user_id = '33333333-3333-4333-8333-333333333333';
update public.restaurant_settings set payment_mode = 'pay_online' where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a';

-- ---------- owner of B (a different tenant) ----------
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from public.orders), 1::bigint, 'owner B sees only their own order');
select is((select count(*) from public.invoices), 0::bigint, 'owner B cannot see restaurant A invoices');
select is((select count(*) from public.payments), 0::bigint, 'owner B cannot see restaurant A payments');
select is((select count(*) from public.tax_rates where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 0::bigint, 'owner B cannot see restaurant A tax rates');

-- ---------- logged-in user with no restaurant ----------
select set_config('request.jwt.claims', '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from public.orders), 0::bigint, 'user without membership sees no orders');
select is((select count(*) from public.memberships), 0::bigint, 'user without membership sees no memberships');
select lives_ok($$select public.create_restaurant('New Place', 'new-place')$$, 'any signed-in user can create a restaurant');
select is((select count(*) from public.memberships where role = 'owner'), 1::bigint, 'creator became owner');
select throws_ok($$select public.create_restaurant('Dup', 'new-place')$$, '23505', null, 'duplicate slug is rejected');
select is((select tax_scheme::text from public.restaurant_tax_settings), 'unregistered', 'new restaurants start with no GST until configured');
select is((select payment_mode::text from public.restaurant_settings), 'pay_at_counter', 'new restaurants default to pay at counter');

-- ---------- guests (anon) ----------
select set_config('request.jwt.claims', '', true);
set local role anon;

select cmp_ok((select count(*) from public.menu_items), '>=', 2::bigint, 'guests can read menus of active restaurants');
select is((select count(*) from public.menu_items where restaurant_id = 'cccccccc-0000-4000-8000-00000000000c'), 0::bigint, 'guests cannot see menus of inactive restaurants');
select is((select count(*) from public.restaurants where is_active = false), 0::bigint, 'guests cannot see inactive restaurants');
select throws_ok($$select * from public.orders$$,                   '42501', null, 'guests cannot read orders');
select throws_ok($$select * from public.order_items$$,              '42501', null, 'guests cannot read order lines');
select throws_ok($$select * from public.payments$$,                 '42501', null, 'guests cannot read payments');
select throws_ok($$select * from public.invoices$$,                 '42501', null, 'guests cannot read invoices');
select throws_ok($$select * from public.dining_tables$$,            '42501', null, 'guests cannot list tables or QR tokens');
select throws_ok($$select * from public.memberships$$,              '42501', null, 'guests cannot read memberships');
select throws_ok($$select * from public.restaurant_tax_settings$$,  '42501', null, 'guests cannot read GSTIN settings');
select throws_ok($$select * from public.inventory_items$$,          '42501', null, 'guests cannot read inventory');
select throws_ok($$insert into public.menu_items (restaurant_id, name, price_paise) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'x', 1)$$,
  '42501', null, 'guests cannot write to the menu');
select throws_ok($$select public.create_restaurant('x', 'xx')$$,   '42501', null, 'guests cannot create restaurants');
select throws_ok($$select public.issue_invoice('a1111111-0000-4000-8000-000000000001')$$, '42501', null, 'guests cannot issue invoices');
select throws_ok($$select * from public.tax_summary_report('aaaaaaaa-0000-4000-8000-00000000000a', current_date, current_date)$$, '42501', null, 'guests cannot run tax reports');

-- QR scan lookup
select is((select count(*) from public.resolve_table('rest-a', 'token-a-table-1')), 0::bigint, 'old token no longer works after rotation (rotated above)');
select is((select count(*) from public.resolve_table('rest-b', 'token-b-table-1')), 1::bigint, 'valid slug + token resolves to a table');
select is((select count(*) from public.resolve_table('rest-a', 'token-b-table-1')), 0::bigint, 'a token from another restaurant does not work');
select is((select count(*) from public.resolve_table('rest-b', 'wrong-token')), 0::bigint, 'wrong token resolves nothing');
select is((select count(*) from public.resolve_table('rest-a', 'token-a-inactive')), 0::bigint, 'inactive table does not resolve');

-- ---------- confirm silent blocked writes really changed nothing (back to superuser) ----------
reset role;
select is((select name from public.menu_items where id = '92222222-0000-4000-8000-000000000001'), 'Item B', 'cross-restaurant UPDATE changed nothing');
select is((select count(*) from public.categories where id = '82222222-0000-4000-8000-000000000001'), 1::bigint, 'cross-restaurant DELETE removed nothing');
select is((select role::text from public.memberships where user_id = '33333333-3333-4333-8333-333333333333'), 'kitchen', 'kitchen self-promotion changed nothing');
select is((select payment_mode::text from public.restaurant_settings where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 'pay_at_counter', 'kitchen cannot change payment mode');

select * from finish();
rollback;
