-- GST configuration rules, item-wise snapshots, invoice numbering and immutability, tax report.
begin;
select * from no_plan();

insert into auth.users (id, email, aud, role) values
  ('11111111-1111-4111-8111-111111111111', 'owner-a@test.local',   'authenticated', 'authenticated'),
  ('22222222-2222-4222-8222-222222222222', 'owner-b@test.local',   'authenticated', 'authenticated'),
  ('33333333-3333-4333-8333-333333333333', 'kitchen-a@test.local', 'authenticated', 'authenticated'),
  ('44444444-4444-4444-8444-444444444444', 'waiter-a@test.local',  'authenticated', 'authenticated');
insert into public.restaurants (id, slug, name) values
  ('aaaaaaaa-0000-4000-8000-00000000000a', 'rest-a', 'Restaurant A'),
  ('bbbbbbbb-0000-4000-8000-00000000000b', 'rest-b', 'Restaurant B');
insert into public.restaurant_settings (restaurant_id) values
  ('aaaaaaaa-0000-4000-8000-00000000000a'), ('bbbbbbbb-0000-4000-8000-00000000000b');
insert into public.restaurant_tax_settings (restaurant_id) values
  ('aaaaaaaa-0000-4000-8000-00000000000a'), ('bbbbbbbb-0000-4000-8000-00000000000b');
insert into public.memberships (user_id, restaurant_id, role) values
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0000-4000-8000-00000000000a', 'owner'),
  ('22222222-2222-4222-8222-222222222222', 'bbbbbbbb-0000-4000-8000-00000000000b', 'owner'),
  ('33333333-3333-4333-8333-333333333333', 'aaaaaaaa-0000-4000-8000-00000000000a', 'kitchen'),
  ('44444444-4444-4444-8444-444444444444', 'aaaaaaaa-0000-4000-8000-00000000000a', 'waiter');
insert into public.dining_tables (id, restaurant_id, label) values
  ('71111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 'T1'),
  ('72222222-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-00000000000b', 'T1');
insert into public.tax_rates (id, restaurant_id, name, rate_percent) values
  ('c1111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 'Sample 5%', 5),
  ('c2222222-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-00000000000b', 'Sample 5% (B)', 5);

-- Restaurant A becomes GST-registered (fake GSTIN with a valid layout).
update public.restaurant_tax_settings set
  tax_scheme = 'regular', gstin = '09ABCDE1234F1ZY', legal_name = 'Demo Hospitality Pvt Ltd',
  address_line = '12 Market Road', city = 'Ghaziabad', pincode = '201001', state_code = '09',
  invoice_prefix = 'DB', default_tax_rate_id = 'c1111111-0000-4000-8000-000000000001'
where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a';

-- ---------- configuration rules ----------
select throws_ok($$update public.restaurant_tax_settings set gstin = 'BAD' where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$,
  '23514', null, 'malformed GSTIN is rejected');
select throws_ok($$update public.restaurant_tax_settings set gstin = null where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$,
  '23514', null, 'a registered restaurant must have a GSTIN');
select throws_ok($$update public.restaurant_tax_settings set gstin = '27ABCDE1234F1Z0' where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$,
  '23514', null, 'GSTIN state prefix must match the configured state');
select throws_ok($$update public.restaurant_tax_settings set invoice_prefix = 'TOOLONG' where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$,
  '23514', null, 'invoice prefix is limited so numbers fit the 16-character rule');
select throws_ok($$insert into public.tax_rates (restaurant_id, name, rate_percent) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'Too high', 101)$$,
  '23514', null, 'tax rate must be between 0 and 100');
select lives_ok($$insert into public.tax_rates (restaurant_id, name, rate_percent) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'Custom 12.5%', 12.5)$$,
  'any rate can be configured, not only standard slabs');
select throws_ok($$insert into public.menu_items (restaurant_id, name, price_paise, tax_rate_id) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'Cross', 100, 'c2222222-0000-4000-8000-000000000001')$$,
  '23503', null, 'a menu item cannot use another restaurant''s tax rate');
insert into public.menu_items (id, restaurant_id, name, price_paise, tax_rate_id, hsn_sac_code) values
  ('91111111-0000-4000-8000-000000000001', 'aaaaaaaa-0000-4000-8000-00000000000a', 'Paneer Tikka', 10000, 'c1111111-0000-4000-8000-000000000001', '996331');
select throws_ok($$delete from public.tax_rates where id = 'c1111111-0000-4000-8000-000000000001'$$,
  '23503', null, 'a tax rate in use cannot be deleted');
select throws_ok($$insert into public.menu_items (restaurant_id, name, price_paise, hsn_sac_code) values ('aaaaaaaa-0000-4000-8000-00000000000a', 'Bad HSN', 100, 'ABC')$$,
  '23514', null, 'HSN/SAC must be 4 to 8 digits');

-- ---------- orders to invoice (5% tax-exclusive, one line each) ----------
-- A1, A2: intra-state. A3: B2B to Maharashtra. A4: used for the waiter test. B1: unregistered restaurant.
insert into public.orders (id, restaurant_id, table_id, prices_include_tax, taxable_paise, cgst_paise, sgst_paise, tax_paise, total_paise)
select o.id, 'aaaaaaaa-0000-4000-8000-00000000000a', '71111111-0000-4000-8000-000000000001', false, 10000, 250, 250, 500, 10500
from (values ('a1000000-0000-4000-8000-000000000001'::uuid), ('a1000000-0000-4000-8000-000000000002'), ('a1000000-0000-4000-8000-000000000003'), ('a1000000-0000-4000-8000-000000000004')) as o(id);
insert into public.order_items (order_id, restaurant_id, menu_item_id, name_snapshot, hsn_sac_code, unit_paise, qty, tax_rate_percent, taxable_paise, cgst_paise, sgst_paise, tax_paise, line_total_paise)
select o.id, 'aaaaaaaa-0000-4000-8000-00000000000a', '91111111-0000-4000-8000-000000000001', 'Paneer Tikka', '996331', 10000, 1, 5, 10000, 250, 250, 500, 10500
from public.orders o where o.restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a';
insert into public.orders (id, restaurant_id, table_id, prices_include_tax, taxable_paise, tax_paise, total_paise) values
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-00000000000b', '72222222-0000-4000-8000-000000000001', true, 5000, 0, 5000);
insert into public.order_items (order_id, restaurant_id, name_snapshot, unit_paise, qty, tax_rate_percent, taxable_paise, tax_paise, line_total_paise) values
  ('b1000000-0000-4000-8000-000000000001', 'bbbbbbbb-0000-4000-8000-00000000000b', 'Thali', 5000, 1, 0, 5000, 0, 5000);

-- ---------- invoice issuing ----------
select throws_ok($$select public.issue_invoice('a1000000-0000-4000-8000-000000000001')$$, '23514', null, 'an unpaid order cannot be invoiced');
update public.orders set pay_status = 'paid' where id in
  ('a1000000-0000-4000-8000-000000000001', 'a1000000-0000-4000-8000-000000000002', 'a1000000-0000-4000-8000-000000000003', 'a1000000-0000-4000-8000-000000000004', 'b1000000-0000-4000-8000-000000000001');

select lives_ok($$select public.issue_invoice('a1000000-0000-4000-8000-000000000001')$$, 'a paid order can be invoiced');
select matches((select invoice_no from public.invoices where order_id = 'a1000000-0000-4000-8000-000000000001'), '^DB/[0-9]{4}/000001$', 'first invoice uses prefix, financial year and 6-digit number');
select cmp_ok((select char_length(invoice_no) from public.invoices where order_id = 'a1000000-0000-4000-8000-000000000001'), '<=', 16, 'invoice number is within the 16-character GST limit');
select is((select kind::text from public.invoices where order_id = 'a1000000-0000-4000-8000-000000000001'), 'tax_invoice', 'registered restaurant gets a tax invoice');
select is((select seller_gstin from public.invoices where order_id = 'a1000000-0000-4000-8000-000000000001'), '09ABCDE1234F1ZY', 'seller GSTIN is stored on the invoice');
select is((select jsonb_array_length(lines) from public.invoices where order_id = 'a1000000-0000-4000-8000-000000000001'), 1, 'invoice keeps item-wise lines');
select is((select lines -> 0 ->> 'hsn' from public.invoices where order_id = 'a1000000-0000-4000-8000-000000000001'), '996331', 'HSN/SAC is kept per line');
select is((select lines -> 0 ->> 'cgst_paise' from public.invoices where order_id = 'a1000000-0000-4000-8000-000000000001'), '250', 'CGST is kept per line');
select is(public.issue_invoice('a1000000-0000-4000-8000-000000000001'), (select id from public.invoices where order_id = 'a1000000-0000-4000-8000-000000000001'), 'issuing twice returns the same invoice');
select lives_ok($$select public.issue_invoice('a1000000-0000-4000-8000-000000000002')$$, 'second invoice');
select matches((select invoice_no from public.invoices where order_id = 'a1000000-0000-4000-8000-000000000002'), '^DB/[0-9]{4}/000002$', 'numbers are consecutive');

-- inter-state B2B
select lives_ok($$select public.issue_invoice('a1000000-0000-4000-8000-000000000003', 'Buyer Co', '27abcde1234f1z0')$$, 'B2B invoice with out-of-state buyer GSTIN');
select is((select supply_type::text from public.invoices where order_id = 'a1000000-0000-4000-8000-000000000003'), 'inter', 'out-of-state buyer makes it an inter-state supply');
select is((select igst_paise from public.invoices where order_id = 'a1000000-0000-4000-8000-000000000003'), 500, 'tax is shown as IGST');
select is((select cgst_paise + sgst_paise from public.invoices where order_id = 'a1000000-0000-4000-8000-000000000003'), 0, 'no CGST/SGST on inter-state supply');
select is((select lines -> 0 ->> 'igst_paise' from public.invoices where order_id = 'a1000000-0000-4000-8000-000000000003'), '500', 'line level IGST matches');
select is((select buyer_state_code from public.invoices where order_id = 'a1000000-0000-4000-8000-000000000003'), '27', 'buyer state comes from the GSTIN');
select throws_ok($$select public.issue_invoice('a1000000-0000-4000-8000-000000000004', 'X', 'NOT-A-GSTIN')$$, '23514', null, 'invalid buyer GSTIN is rejected');

-- snapshot and immutability
update public.restaurant_tax_settings set legal_name = 'Renamed Pvt Ltd' where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a';
select is((select seller_legal_name from public.invoices where order_id = 'a1000000-0000-4000-8000-000000000001'), 'Demo Hospitality Pvt Ltd', 'later settings changes do not alter issued invoices');
select throws_ok($$update public.invoices set total_paise = 1$$, '42501', null, 'issued invoices cannot be edited');
select throws_ok($$delete from public.invoices$$, '42501', null, 'issued invoices cannot be deleted');

-- unregistered restaurant
select lives_ok($$select public.issue_invoice('b1000000-0000-4000-8000-000000000001')$$, 'unregistered restaurant can issue a bill');
select is((select kind::text from public.invoices where order_id = 'b1000000-0000-4000-8000-000000000001'), 'bill_of_supply', 'unregistered restaurant gets a Bill of Supply');
select matches((select invoice_no from public.invoices where order_id = 'b1000000-0000-4000-8000-000000000001'), '^INV/[0-9]{4}/000001$', 'each restaurant has its own invoice sequence');
select is((select tax_paise from public.invoices where order_id = 'b1000000-0000-4000-8000-000000000001'), 0, 'no tax on a Bill of Supply');

-- ---------- tax report (service role / superuser first) ----------
select is((select count(*) from public.tax_summary_report('aaaaaaaa-0000-4000-8000-00000000000a', current_date - 2, current_date + 2)), 1::bigint, 'report groups by rate and HSN/SAC');
select is((select sum(taxable_paise) from public.tax_summary_report('aaaaaaaa-0000-4000-8000-00000000000a', current_date - 2, current_date + 2)), 30000::numeric, 'report: taxable value');
select is((select sum(cgst_paise) from public.tax_summary_report('aaaaaaaa-0000-4000-8000-00000000000a', current_date - 2, current_date + 2)), 500::numeric, 'report: CGST (two intra-state invoices)');
select is((select sum(igst_paise) from public.tax_summary_report('aaaaaaaa-0000-4000-8000-00000000000a', current_date - 2, current_date + 2)), 500::numeric, 'report: IGST (one inter-state invoice)');
select is((select sum(tax_paise) from public.tax_summary_report('aaaaaaaa-0000-4000-8000-00000000000a', current_date - 2, current_date + 2)), 1500::numeric, 'report: total tax');
select is((select count(*) from public.tax_summary_report('aaaaaaaa-0000-4000-8000-00000000000a', current_date + 10, current_date + 12)), 0::bigint, 'report respects the date range');

-- ---------- roles ----------
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
set local role authenticated;
select is((select count(*) from public.tax_summary_report('aaaaaaaa-0000-4000-8000-00000000000a', current_date - 2, current_date + 2)), 1::bigint, 'owner can run the tax report');
select is((select count(*) from public.invoices), 3::bigint, 'owner sees own restaurant invoices only');
select lives_ok($$update public.restaurant_tax_settings set invoice_footer = 'Visit again' where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$, 'owner can edit GST settings');
select lives_ok($$update public.restaurant_settings set payment_mode = 'both' where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$, 'owner can change payment mode');

select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select * from public.tax_summary_report('aaaaaaaa-0000-4000-8000-00000000000a', current_date - 2, current_date + 2)$$, '42501', null, 'another restaurant''s owner cannot run the report');
select is((select count(*) from public.invoices where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), 0::bigint, 'another restaurant cannot read these invoices');

select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
set local role authenticated;
select throws_ok($$select public.issue_invoice('a1000000-0000-4000-8000-000000000004')$$, '42501', null, 'kitchen cannot issue invoices');
select throws_ok($$select * from public.tax_summary_report('aaaaaaaa-0000-4000-8000-00000000000a', current_date - 2, current_date + 2)$$, '42501', null, 'kitchen cannot run tax reports');

select set_config('request.jwt.claims', '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}', true);
set local role authenticated;
select lives_ok($$select public.issue_invoice('a1000000-0000-4000-8000-000000000004')$$, 'waiter can issue an invoice');
select lives_ok($$update public.restaurant_tax_settings set gstin = null where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'$$, 'waiter GST edit is accepted by the parser but RLS blocks it (0 rows)');

reset role;
select is((select gstin from public.restaurant_tax_settings where restaurant_id = 'aaaaaaaa-0000-4000-8000-00000000000a'), '09ABCDE1234F1ZY', 'waiter could not change the GSTIN');
select * from finish();
rollback;
