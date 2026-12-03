-- Order numbering, status flow, payment rules and amount integrity.
begin;
select * from no_plan();

insert into auth.users (id, email, aud, role) values
  ('33333333-3333-4333-8333-333333333333', 'kitchen@test.local', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-8444-444444444444', 'waiter@test.local',  'authenticated', 'authenticated'),
  ('11111111-1111-4111-8111-111111111111', 'owner@test.local',   'authenticated', 'authenticated');
insert into public.restaurants (id, slug, name) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'rest-a', 'Restaurant A'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'rest-b', 'Restaurant B');
insert into public.restaurant_settings (restaurant_id) values
  ('aaaaaaaa-0000-4000-8000-00000000000a'), ('bbbbbbbb-0000-4000-8000-00000000000b');
insert into public.memberships (user_id, restaurant_id, role) values
  ('33333333-3333-4333-8333-333333333333', 'aaaaaaaa-0000-4000-8000-00000000000a', 'kitchen'),
  ('44444444-4444-4444-8444-444444444444', 'aaaaaaaa-0000-4000-8000-00000000000a', 'waiter'),
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-00000000000a', 'owner');
insert into public.dining_tables (id, restaurant_id, label) values
  ('71111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 'T1'),
  ('72222222-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-00000000000b', 'T1');

-- o1..o3 and o5: counter orders. o4: online order awaiting payment. oB: restaurant B.
insert into public.orders (id, restaurant_id, table_id, status, payment_method, prices_include_tax, taxable_paise, cgst_paise, sgst_paise, tax_paise, total_paise) values
  ('a0000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', '71111111-0000-4000-8000-000000000001', 'placed', 'counter', false, 1000, 25, 25, 50, 1050),
  ('a0000000-0000-4000-8000-000000000002', 'aaaaaaaa-0000-4000-8000-00000000000a', '71111111-0000-4000-8000-000000000001', 'placed', 'counter', false, 1000, 25, 25, 50, 1050),
  ('a0000000-0000-4000-8000-000000000003', 'aaaaaaaa-0000-4000-8000-00000000000a', '71111111-0000-4000-8000-000000000001', 'placed', 'counter', false, 1000, 25, 25, 50, 1050),
  ('a0000000-0000-4000-8000-000000000004', 'aaaaaaaa-0000-4000-8000-00000000000a', '71111111-0000-4000-8000-000000000001', 'pending_payment', 'online', false, 1000, 25, 25, 50, 1050),
  ('b0000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-00000000000b', '72222222-0000-4000-8000-000000000001', 'placed', 'counter', false, 1000, 25, 25, 50, 1050);

-- ---------- numbering ----------
select is((select public_no from public.orders where id = 'a0000000-0000-4000-8000-000000000001'), 1, 'first order of the day is #1');
select is((select public_no from public.orders where id = 'a0000000-0000-4000-8000-000000000003'), 3, 'numbers increase per restaurant');
select is((select public_no from public.orders where id = 'b0000000-0000-4000-8000-000000000001'), 1, 'each restaurant has its own counter');

-- ---------- integrity constraints ----------
select throws_ok($$insert into public.orders (restaurant_id, table_id, prices_include_tax, taxable_paise, cgst_paise, sgst_paise, tax_paise, total_paise) values ('aaaaaaaa-0000-4000-8000-00000000000a', '71111111-0000-4000-8000-000000000001', false, 1000, 25, 25, 50, 9999)$$,
  '23514', null, 'total must equal taxable + tax + round-off');
select throws_ok($$insert into public.orders (restaurant_id, table_id, prices_include_tax, taxable_paise, cgst_paise, sgst_paise, tax_paise, total_paise) values ('aaaaaaaa-0000-4000-8000-00000000000a', '71111111-0000-4000-8000-000000000001', false, 1000, 25, 20, 50, 1050)$$,
  '23514', null, 'tax must equal CGST + SGST + IGST');
select throws_ok($$insert into public.orders (restaurant_id, table_id, prices_include_tax, taxable_paise, tax_paise, total_paise) values ('aaaaaaaa-0000-4000-8000-00000000000a', '72222222-0000-4000-8000-000000000001', false, 1000, 0, 1000)$$,
  '23503', null, 'an order cannot use another restaurant''s table');
select throws_ok($$insert into public.order_items (order_id, restaurant_id, name_snapshot, unit_paise, qty, taxable_paise, cgst_paise, sgst_paise, tax_paise, line_total_paise) values ('a0000000-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 'X', 100, 1, 100, 3, 3, 6, 999)$$,
  '23514', null, 'order line total must equal taxable + tax');
select throws_ok($$update public.orders set total_paise = 1 where id = 'a0000000-0000-4000-8000-000000000001'$$,
  '42501', null, 'even server code cannot rewrite order amounts');

-- ---------- staff status flow ----------
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$update public.orders set status = 'accepted'  where id = 'a0000000-0000-4000-8000-000000000001'$$, 'kitchen: placed -> accepted');
select throws_ok($$update public.orders set status = 'ready'    where id = 'a0000000-0000-4000-8000-000000000001'$$, '23514', null, 'cannot skip accepted -> ready');
select lives_ok($$update public.orders set status = 'preparing' where id = 'a0000000-0000-4000-8000-000000000001'$$, 'kitchen: accepted -> preparing');
select lives_ok($$update public.orders set status = 'ready'     where id = 'a0000000-0000-4000-8000-000000000001'$$, 'kitchen: preparing -> ready');
select throws_ok($$update public.orders set status = 'cancelled' where id = 'a0000000-0000-4000-8000-000000000002'$$, '42501', null, 'kitchen cannot cancel orders');
select throws_ok($$update public.orders set pay_status = 'paid' where id = 'a0000000-0000-4000-8000-000000000003'$$, '42501', null, 'kitchen cannot take payment');

-- ---------- waiter ----------
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$update public.orders set status = 'served' where id = 'a0000000-0000-4000-8000-000000000001'$$, 'waiter: ready -> served');
select throws_ok($$update public.orders set status = 'placed' where id = 'a0000000-0000-4000-8000-000000000001'$$, '23514', null, 'served orders cannot go backwards');
select lives_ok($$update public.orders set status = 'cancelled' where id = 'a0000000-0000-4000-8000-000000000002'$$, 'waiter can cancel a placed order');
select throws_ok($$update public.orders set status = 'accepted' where id = 'a0000000-0000-4000-8000-000000000002'$$, '23514', null, 'cancelled orders cannot be revived');
select lives_ok($$update public.orders set pay_status = 'paid' where id = 'a0000000-0000-4000-8000-000000000003'$$, 'waiter marks a counter order paid');
select throws_ok($$update public.orders set pay_status = 'unpaid' where id = 'a0000000-0000-4000-8000-000000000003'$$, '42501', null, 'staff cannot un-pay an order');
select throws_ok($$update public.orders set pay_status = 'paid' where id = 'a0000000-0000-4000-8000-000000000004'$$, '42501', null, 'staff cannot mark an ONLINE order paid');
select throws_ok($$update public.orders set payment_method = 'counter' where id = 'a0000000-0000-4000-8000-000000000004'$$, '42501', null, 'payment method cannot be switched by staff');

-- ---------- server (service role / superuser: no JWT) ----------
reset role;
select lives_ok($$update public.orders set pay_status = 'paid' where id = 'a0000000-0000-4000-8000-000000000004'$$, 'server confirms an online payment');
select lives_ok($$update public.orders set status = 'placed'   where id = 'a0000000-0000-4000-8000-000000000004'$$, 'server moves paid order pending_payment -> placed');
select is((select status::text from public.orders where id = 'a0000000-0000-4000-8000-000000000001'), 'served', 'final state check');

select * from finish();
rollback;
