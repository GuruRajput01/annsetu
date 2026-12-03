-- 0003: GST configuration. NO tax rate is hardcoded anywhere: each restaurant defines its own
-- rates, assigns them to menu items, and chooses how its prices and invoices behave.

-- Reference list of Indian GST state/UT codes (used for GSTIN prefix and place of supply).
-- Please verify against the current official list before production use.
create table public.gst_state_codes (
  code text primary key check (code ~ '^[0-9]{2}$'),
  name text not null
);
insert into public.gst_state_codes (code, name) values
  ('01','Jammu and Kashmir'),('02','Himachal Pradesh'),('03','Punjab'),('04','Chandigarh'),
  ('05','Uttarakhand'),('06','Haryana'),('07','Delhi'),('08','Rajasthan'),('09','Uttar Pradesh'),
  ('10','Bihar'),('11','Sikkim'),('12','Arunachal Pradesh'),('13','Nagaland'),('14','Manipur'),
  ('15','Mizoram'),('16','Tripura'),('17','Meghalaya'),('18','Assam'),('19','West Bengal'),
  ('20','Jharkhand'),('21','Odisha'),('22','Chhattisgarh'),('23','Madhya Pradesh'),('24','Gujarat'),
  ('26','Dadra and Nagar Haveli and Daman and Diu'),('27','Maharashtra'),('29','Karnataka'),
  ('30','Goa'),('31','Lakshadweep'),('32','Kerala'),('33','Tamil Nadu'),('34','Puducherry'),
  ('35','Andaman and Nicobar Islands'),('36','Telangana'),('37','Andhra Pradesh'),('38','Ladakh'),
  ('97','Other Territory'),('99','Centre Jurisdiction');

-- Tax rates a restaurant has defined, e.g. "GST 5%". rate_percent is the TOTAL GST rate;
-- it is split into CGST + SGST (or charged as IGST) at calculation time.
create table public.tax_rates (
  id            uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  name          text not null check (char_length(name) between 1 and 60),
  rate_percent  numeric(5,2) not null check (rate_percent >= 0 and rate_percent <= 100),
  is_active     boolean not null default true,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (restaurant_id, name),
  unique (id, restaurant_id)          -- lets other tables prove a rate belongs to the SAME restaurant
);
create trigger tax_rates_touch before update on public.tax_rates
  for each row execute function public.touch_updated_at();

-- One row per restaurant: legal identity and GST behaviour.
create table public.restaurant_tax_settings (
  restaurant_id        uuid primary key references public.restaurants(id) on delete cascade,
  tax_scheme           public.tax_scheme not null default 'unregistered',
  gstin                text check (gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  legal_name           text check (char_length(legal_name) between 2 and 200),
  trade_name           text check (char_length(trade_name) <= 200),
  address_line         text check (char_length(address_line) <= 400),
  city                 text,
  pincode              text check (pincode ~ '^[1-9][0-9]{5}$'),
  state_code           text references public.gst_state_codes(code),
  fssai_license        text check (fssai_license ~ '^[0-9]{14}$'),
  prices_include_tax   boolean not null default true,    -- true: menu price is what the guest pays
  default_tax_rate_id  uuid,                             -- used for items with no rate of their own
  round_total_to_rupee boolean not null default true,
  invoice_prefix       text not null default 'INV' check (invoice_prefix ~ '^[A-Z0-9]{1,4}$'),
  invoice_footer       text check (char_length(invoice_footer) <= 300),
  updated_at           timestamptz not null default now(),
  foreign key (default_tax_rate_id, restaurant_id) references public.tax_rates (id, restaurant_id),
  -- GSTIN's first two digits are the state code.
  constraint gstin_matches_state check (gstin is null or state_code is null or left(gstin, 2) = state_code),
  -- Registered businesses must provide the details that GST invoices legally need.
  constraint registered_needs_details check (
    tax_scheme = 'unregistered'
    or (gstin is not null and state_code is not null and legal_name is not null and address_line is not null)
  )
);
create trigger restaurant_tax_settings_touch before update on public.restaurant_tax_settings
  for each row execute function public.touch_updated_at();
-- Note: the GSTIN check-character (checksum) is validated in the app (src/lib/gst/gstin.ts).
