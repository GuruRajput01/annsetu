-- Module 2: who may change payment/GST settings, and onboarding rules (create_restaurant).
begin;
select * from no_plan();

insert into auth.users (id, email, aud, role) values
  ('11111111-1111-4111-8111-111111111111', 'owner-a@test.local',   'authenticated', 'authenticated'),
  ('66666666-6666-4666-8666-666666666666', 'manager-a@test.local', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-8444-444444444444', 'waiter-a@test.local',  'authenticated', 'authenticated'),
  ('22222222-2222-4222-8222-222222222222', 'owner-b@test.local',   'authenticated', 'authenticated'),
  ('55555555-5555-4555-8555-555555555555', 'newbie@test.local',    'authenticated', 'authenticated');
insert into public.restaurants (id, slug, name) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'rest-a', 'Restaurant A'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'rest-b', 'Restaurant B');
insert into public.restaurant_settings (restaurant_id) values
  ('aaaaaaaa-0000-4000-8000-00000000000a'), ('bbbbbbbb-0000-4000-8000-00000000000b');
insert into public.restaurant_tax_settings (restaurant_id) values
  ('aaaaaaaa-0000-4000-8000-00000000000a'), ('bbbbbbbb-0000-4000-8000-00000000000b');
insert into public.memberships (user_id, restaurant_id, role) values
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-00000000000a', 'owner'),
  ('66666666-6666-4666-8666-666666666666', 'aaaaaaaa-0000-4000-8000-00000000000a', 'manager'),
  ('44444444-4444-4444-8444-444444444444', 'aaaaaaaa-0000-4000-8000-00000000000a', 'waiter'),
  ('22222222-2222-4222-8222-222222222222', 'bbbbbbbb-0000-4000-8000-00000000000b', 'owner');
insert into public.tax_rates (id, restaurant_id, name, rate_percent) values
  ('c1111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 'Rate A', 5),
  ('c2222222-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-00000000000b', 'Rate B', 5);

-- ================= owner A =================
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$update public.restaurant_settings set payment_mode = 'both', accepting_orders = false where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$, 'owner changes payment mode');
select is((select payment_mode::text from public.restaurant_settings where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 'both', 'payment mode saved');
select throws_ok($$update public.restaurant_settings set payment_mode = 'free_food' where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$, '22P02', null, 'unknown payment mode is rejected by the database');
select lives_ok($$update public.restaurant_tax_settings set tax_scheme = 'regular', gstin = '09ABCDE1234F1ZY', legal_name = 'A Pvt Ltd', address_line = '1 Road', state_code = '09', default_tax_rate_id = 'c1111111-0000-4000-8000-000000000001', prices_include_tax = false where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$, 'owner completes GST setup');
select is((select prices_include_tax from public.restaurant_tax_settings where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), false, 'tax-inclusive toggle saved');
select throws_ok($$update public.restaurant_tax_settings set default_tax_rate_id = 'c2222222-0000-4000-8000-000000000001' where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$, '23503', null, 'default rate from another restaurant is rejected');
select lives_ok($$insert into public.tax_rates (restaurant_id, name, rate_percent) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'Rate 12.5', 12.5)$$, 'owner adds a rate');
select throws_ok($$insert into public.tax_rates (restaurant_id, name, rate_percent) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'Rate A', 5)$$, '23505', null, 'duplicate rate name is rejected');
select throws_ok($$insert into public.tax_rates (restaurant_id, name, rate_percent) values ('bbbbbbbb-0000-4000-8000-00000000000b', 'Injected', 5)$$, '42501', null, 'owner A cannot add rates to restaurant B');
select throws_ok($$delete from public.tax_rates where id = 'c1111111-0000-4000-8000-000000000001'$$, '23503', null, 'the default rate cannot be deleted while in use');
select throws_ok($$update public.restaurants set slug = 'hijack' where id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$, '42501', null, 'slug column is not writable');
select throws_ok($$update public.restaurants set currency = 'USD' where id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$, '42501', null, 'currency column is not writable');
select throws_ok($$update public.restaurants set timezone = 'UTC' where id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$, '42501', null, 'timezone column is not writable');
select lives_ok($$update public.restaurants set name = 'Restaurant A Renamed' where id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$, 'owner can rename the restaurant');

-- ================= manager A =================
select set_config('request.jwt.claims', '{"sub":"66666666-6666-4666-8666-666666666666","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$update public.restaurant_settings set payment_mode = 'pay_at_counter', accepting_orders = true where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$, 'manager changes payment mode');
select is((select payment_mode::text from public.restaurant_settings), 'pay_at_counter', 'manager payment change took effect');
select is((select count(*) from public.restaurant_tax_settings), 1::bigint, 'manager can read GST settings');
select is((select count(*) from public.tax_rates), 2::bigint, 'manager can read tax rates');
update public.restaurant_tax_settings set gstin = null, legal_name = 'Manager Edit' where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a';
select throws_ok($$insert into public.tax_rates (restaurant_id, name, rate_percent) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'Mgr rate', 1)$$, '42501', null, 'manager cannot add tax rates');
update public.tax_rates set rate_percent = 99 where id = 'c1111111-0000-4000-8000-000000000001';
delete from public.tax_rates where name = 'Rate 12.5';
update public.restaurants set name = 'Renamed by manager' where id = 'aaaaaaaa-0000-4000-8000-00000000000a';
select throws_ok($$insert into public.memberships (user_id, restaurant_id, role) values ('55555555-5555-4555-8555-555555555555', 'aaaaaaaa-0000-4000-8000-00000000000a', 'manager')$$, '42501', null, 'manager cannot add team members');

-- ================= waiter A =================
select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}', true);
set local role authenticated;
update public.restaurant_settings set payment_mode = 'pay_online' where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a';
select is((select count(*) from public.restaurant_tax_settings), 0::bigint, 'waiter cannot read GST settings');
select is((select count(*) from public.tax_rates), 0::bigint, 'waiter cannot read tax rates');

-- ================= owner B (other tenant) =================
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
set local role authenticated;
update public.restaurant_settings set payment_mode = 'both' where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a';
update public.restaurant_tax_settings set legal_name = 'B was here' where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a';
select is((select count(*) from public.restaurant_settings where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 0::bigint, 'owner B cannot even see restaurant A settings');

-- ================= verify the silent blocks changed nothing (superuser) =================
reset role;
select is((select payment_mode::text from public.restaurant_settings where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 'pay_at_counter', 'waiter and other-tenant payment edits changed nothing');
select is((select legal_name from public.restaurant_tax_settings where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 'A Pvt Ltd', 'manager and other-tenant GST edits changed nothing');
select is((select gstin from public.restaurant_tax_settings where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), '09ABCDE1234F1ZY', 'GSTIN untouched by non-owners');
select is((select rate_percent from public.tax_rates where id = 'c1111111-0000-4000-8000-000000000001'), 5.00::numeric, 'manager could not edit tax rates');
select is((select count(*) from public.tax_rates where name = 'Rate 12.5'), 1::bigint, 'manager could not delete tax rates');
select is((select name from public.restaurants where id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 'Restaurant A Renamed', 'only the owner can rename');

-- ================= onboarding =================
select set_config('request.jwt.claims', '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.create_restaurant('Valid Name', '-bad-slug')$$, '23514', null, 'slug cannot start with a hyphen');
select throws_ok($$select public.create_restaurant('Valid Name', 'has space')$$, '23514', null, 'slug cannot contain spaces');
select throws_ok($$select public.create_restaurant('A', 'good-slug')$$, '23514', null, 'name must be at least 2 characters');
select throws_ok($$select public.create_restaurant('Dup', 'rest-a')$$, '23505', null, 'slug already used by another restaurant');
select lives_ok($$select public.create_restaurant('  Mixed Case Cafe ', ' Mixed-Case ')$$, 'name and slug are trimmed, slug is lowercased');
select is((select slug from public.restaurants where name = 'Mixed Case Cafe'), 'mixed-case', 'stored slug is normalised');
select is((select role::text from public.memberships where user_id = '55555555-5555-4555-8555-555555555555' limit 1), 'owner', 'creator becomes owner');
select lives_ok($$select public.create_restaurant('Second', 'second-one')$$, 'second restaurant');
select lives_ok($$select public.create_restaurant('Third', 'third-one')$$, 'third restaurant');
select lives_ok($$select public.create_restaurant('Fourth', 'fourth-one')$$, 'fourth restaurant');
select lives_ok($$select public.create_restaurant('Fifth', 'fifth-one')$$, 'fifth restaurant');
select throws_ok($$select public.create_restaurant('Sixth', 'sixth-one')$$, '54000', null, 'account limit of 5 restaurants is enforced');

reset role;
select * from finish();
rollback;
