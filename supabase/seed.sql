-- Demo data for LOCAL DEVELOPMENT ONLY. Do not run against production.
-- Runs automatically after migrations on `npx supabase db reset`.
--
-- The tax rates below are SAMPLE DATA entered into the configurable tax_rates table, exactly as an
-- owner would enter them in the dashboard. Nothing in the application code assumes these values.
-- The GSTIN is FAKE (valid checksum, not a real business).

-- ============================================================ Restaurant 1: GST-registered
insert into public.restaurants (id, slug, name) values
  ('a0000000-0000-4000-8000-000000000001', 'demo-bistro', 'Demo Bistro');

insert into public.restaurant_settings (restaurant_id, payment_mode) values
  ('a0000000-0000-4000-8000-000000000001', 'pay_at_counter');

insert into public.tax_rates (id, restaurant_id, name, rate_percent) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'GST 5%',  5),
  ('b0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'GST 18%', 18),
  ('b0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 'GST 0%',  0);

insert into public.restaurant_tax_settings
  (restaurant_id, tax_scheme, gstin, legal_name, trade_name, address_line, city, pincode, state_code,
   fssai_license, prices_include_tax, default_tax_rate_id, round_total_to_rupee, invoice_prefix, invoice_footer)
values
  ('a0000000-0000-4000-8000-000000000001', 'regular', '09ABCDE1234F1ZY', 'Demo Hospitality Pvt Ltd', 'Demo Bistro',
   '12 Market Road', 'Ghaziabad', '201001', '09', '12345678901234', true,
   'b0000000-0000-4000-8000-000000000001', true, 'DB', 'Thank you for dining with us.');

insert into public.categories (id, restaurant_id, name, sort_order) values
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'Starters', 1),
  ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000001', 'Main course', 2),
  ('c0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000001', 'Breads', 3),
  ('c0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000001', 'Drinks', 4),
  ('c0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000001', 'Desserts', 5);

-- tax_rate_id NULL means "use the restaurant's default rate". Packaged water is given its own rate
-- to demonstrate item-wise tax.
insert into public.menu_items (id, restaurant_id, category_id, tax_rate_id, name, description, price_paise, hsn_sac_code, is_veg, tags, sort_order) values
  ('d0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000001',null,'Paneer Tikka','Char-grilled cottage cheese with mint chutney',26000,'996331',true,'{popular}',1),
  ('d0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000001',null,'Chicken Seekh Kebab','Minced chicken skewers from the tandoor',28000,'996331',false,'{}',2),
  ('d0000000-0000-4000-8000-000000000003','a0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000001',null,'Crispy Corn','Fried sweet corn tossed with pepper and lime',19000,'996331',true,'{}',3),
  ('d0000000-0000-4000-8000-000000000004','a0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000002',null,'Paneer Butter Masala','Creamy tomato gravy, cottage cheese',29000,'996331',true,'{popular}',1),
  ('d0000000-0000-4000-8000-000000000005','a0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000002',null,'Dal Makhani','Black lentils simmered overnight',25000,'996331',true,'{}',2),
  ('d0000000-0000-4000-8000-000000000006','a0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000002',null,'Butter Chicken','Tandoori chicken in rich tomato gravy',34000,'996331',false,'{popular}',3),
  ('d0000000-0000-4000-8000-000000000007','a0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000002',null,'Veg Biryani','Basmati rice layered with vegetables and raita',24000,'996331',true,'{}',4),
  ('d0000000-0000-4000-8000-000000000008','a0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000003',null,'Butter Naan','Soft leavened bread, brushed with butter',6000,'996331',true,'{}',1),
  ('d0000000-0000-4000-8000-000000000009','a0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000003',null,'Garlic Naan','Naan with roasted garlic and coriander',7000,'996331',true,'{}',2),
  ('d0000000-0000-4000-8000-000000000010','a0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000004','b0000000-0000-4000-8000-000000000002','Packaged Water 1L','Sealed bottle',2000,'2201',true,'{}',1),
  ('d0000000-0000-4000-8000-000000000011','a0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000004',null,'Sweet Lassi','Thick yoghurt drink',9000,'996331',true,'{}',2),
  ('d0000000-0000-4000-8000-000000000012','a0000000-0000-4000-8000-000000000001','c0000000-0000-4000-8000-000000000005',null,'Gulab Jamun (2 pc)','Warm milk dumplings in cardamom syrup',12000,'996331',true,'{}',1);

insert into public.dining_tables (restaurant_id, label)
select 'a0000000-0000-4000-8000-000000000001', 'T' || n from generate_series(1, 6) as n;

insert into public.inventory_items (id, restaurant_id, name, unit, stock, low_stock_at) values
  ('e0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001','Paneer','kg',12,3),
  ('e0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000001','Basmati rice','kg',30,8),
  ('e0000000-0000-4000-8000-000000000003','a0000000-0000-4000-8000-000000000001','Butter','kg',5,1),
  ('e0000000-0000-4000-8000-000000000004','a0000000-0000-4000-8000-000000000001','Packaged water 1L','bottle',48,12);

insert into public.recipe_items (menu_item_id, inventory_item_id, restaurant_id, qty) values
  ('d0000000-0000-4000-8000-000000000001','e0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001',0.150),
  ('d0000000-0000-4000-8000-000000000004','e0000000-0000-4000-8000-000000000001','a0000000-0000-4000-8000-000000000001',0.120),
  ('d0000000-0000-4000-8000-000000000004','e0000000-0000-4000-8000-000000000003','a0000000-0000-4000-8000-000000000001',0.020),
  ('d0000000-0000-4000-8000-000000000007','e0000000-0000-4000-8000-000000000002','a0000000-0000-4000-8000-000000000001',0.180),
  ('d0000000-0000-4000-8000-000000000010','e0000000-0000-4000-8000-000000000004','a0000000-0000-4000-8000-000000000001',1);

-- ============================================================ Restaurant 2: unregistered (no GST collected)
insert into public.restaurants (id, slug, name) values
  ('a0000000-0000-4000-8000-000000000002', 'spice-lane', 'Spice Lane');
insert into public.restaurant_settings (restaurant_id, payment_mode) values
  ('a0000000-0000-4000-8000-000000000002', 'both');
insert into public.restaurant_tax_settings (restaurant_id, tax_scheme, legal_name, address_line, city, invoice_prefix) values
  ('a0000000-0000-4000-8000-000000000002', 'unregistered', 'Spice Lane', '4 Station Road', 'Meerut', 'SL');
insert into public.categories (id, restaurant_id, name, sort_order) values
  ('c0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000002', 'Snacks', 1);
insert into public.menu_items (restaurant_id, category_id, name, description, price_paise, is_veg) values
  ('a0000000-0000-4000-8000-000000000002','c0000000-0000-4000-8000-000000000011','Samosa (2 pc)','Crisp pastry with spiced potato',4000,true),
  ('a0000000-0000-4000-8000-000000000002','c0000000-0000-4000-8000-000000000011','Masala Chai','Ginger and cardamom tea',2000,true);
insert into public.dining_tables (restaurant_id, label)
select 'a0000000-0000-4000-8000-000000000002', 'T' || n from generate_series(1, 3) as n;
