-- 0006: GST invoices.
-- An invoice is a frozen snapshot of the order plus the seller's legal details at that moment.
-- GST rule of thumb: invoice numbers are consecutive, unique per financial year (April to March)
-- and at most 16 characters. Format here: PREFIX/YYZZ/NNNNNN, e.g. DB/2627/000042 (15 characters).

create table public.invoice_sequences (
  restaurant_id uuid not null references public.restaurants(id) on delete cascade,
  fiscal_year   text not null,
  last_no       integer not null default 0,
  primary key (restaurant_id, fiscal_year)
);

create table public.invoices (
  id                 uuid primary key default gen_random_uuid(),
  restaurant_id      uuid not null references public.restaurants(id),
  order_id           uuid not null unique,         -- at most one invoice per order
  invoice_no         text not null check (char_length(invoice_no) <= 16),
  fiscal_year        text not null,
  seq                integer not null,
  kind               public.invoice_kind not null,
  issued_at          timestamptz not null default now(),
  seller_legal_name  text not null,
  seller_trade_name  text,
  seller_gstin       text,
  seller_address     text not null,
  seller_state_code  text references public.gst_state_codes(code),
  seller_fssai       text,
  buyer_name         text,
  buyer_gstin        text check (buyer_gstin ~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  buyer_state_code   text references public.gst_state_codes(code),
  supply_type        public.supply_type not null,
  prices_include_tax boolean not null,
  lines              jsonb not null,               -- item-wise snapshot incl. HSN/SAC, rate, CGST/SGST/IGST
  taxable_paise      integer not null,
  cgst_paise         integer not null,
  sgst_paise         integer not null,
  igst_paise         integer not null,
  tax_paise          integer not null,
  round_off_paise    integer not null,
  total_paise        integer not null,
  footer             text,
  unique (restaurant_id, invoice_no),
  unique (restaurant_id, fiscal_year, seq),
  foreign key (order_id, restaurant_id) references public.orders (id, restaurant_id),
  constraint invoices_tax_split  check (tax_paise = cgst_paise + sgst_paise + igst_paise),
  constraint invoices_total_math check (total_paise = taxable_paise + tax_paise + round_off_paise)
);
create index invoices_report_idx on public.invoices (restaurant_id, issued_at);

-- Issued invoices can never be edited or deleted. Corrections are done with a credit note (future module).
create function public.invoices_immutable() returns trigger
language plpgsql as $$
begin
  raise exception 'Issued invoices cannot be changed or deleted' using errcode = '42501';
end $$;
create trigger invoices_no_update before update on public.invoices
  for each row execute function public.invoices_immutable();
create trigger invoices_no_delete before delete on public.invoices
  for each row execute function public.invoices_immutable();

-- Issues (or returns the existing) invoice for a PAID order. Safe to call repeatedly.
--   regular restaurants      -> "tax_invoice"
--   composition/unregistered -> "bill_of_supply" (no GST collected)
-- If a buyer GSTIN from another state is given (B2B), tax is re-expressed as IGST.
create function public.issue_invoice(
  p_order_id uuid,
  p_buyer_name text default null,
  p_buyer_gstin text default null,
  p_buyer_state_code text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  o        public.orders%rowtype;
  r        public.restaurants%rowtype;
  ts       public.restaurant_tax_settings%rowtype;
  existing uuid;
  inv_id   uuid;
  v_tz     text;
  v_local  date;
  v_sy     integer;
  v_fy     text;
  v_seq    integer;
  v_prefix text;
  v_supply public.supply_type := 'intra';
  v_buyer_state text := nullif(trim(p_buyer_state_code), '');
  v_buyer_gstin text := nullif(upper(trim(p_buyer_gstin)), '');
  v_lines  jsonb;
  v_cgst   integer; v_sgst integer; v_igst integer;
begin
  -- Lock the order row so two simultaneous calls cannot create two invoices.
  select * into o from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;
  if auth.uid() is not null
     and not public.is_member(o.restaurant_id, array['owner','manager','waiter']::public.member_role[]) then
    raise exception 'Your role cannot issue invoices' using errcode = '42501';
  end if;

  select id into existing from public.invoices where order_id = p_order_id;
  if found then
    return existing;
  end if;

  if o.status = 'cancelled' then
    raise exception 'Cancelled orders cannot be invoiced' using errcode = '23514';
  end if;
  if o.pay_status <> 'paid' then
    raise exception 'An invoice can only be issued for a paid order' using errcode = '23514';
  end if;

  select * into r  from public.restaurants where id = o.restaurant_id;
  select * into ts from public.restaurant_tax_settings where restaurant_id = o.restaurant_id;

  if v_buyer_gstin is not null then
    if v_buyer_gstin !~ '^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$' then
      raise exception 'Buyer GSTIN format is invalid' using errcode = '23514';
    end if;
    v_buyer_state := left(v_buyer_gstin, 2);   -- GSTIN decides the state
  end if;
  if ts.tax_scheme = 'regular' and v_buyer_state is not null and v_buyer_state <> ts.state_code then
    v_supply := 'inter';
  end if;

  -- Financial year label from the restaurant's local date: Apr 2026 - Mar 2027 -> "2627".
  v_tz := coalesce(r.timezone, 'Asia/Kolkata');
  v_local := (now() at time zone v_tz)::date;
  v_sy := case when extract(month from v_local) >= 4 then extract(year from v_local)::int else extract(year from v_local)::int - 1 end;
  v_fy := lpad((v_sy % 100)::text, 2, '0') || lpad(((v_sy + 1) % 100)::text, 2, '0');
  v_prefix := coalesce(ts.invoice_prefix, 'INV');

  insert into public.invoice_sequences (restaurant_id, fiscal_year, last_no)
  values (o.restaurant_id, v_fy, 1)
  on conflict (restaurant_id, fiscal_year) do update set last_no = public.invoice_sequences.last_no + 1
  returning last_no into v_seq;

  select coalesce(jsonb_agg(jsonb_build_object(
           'name', oi.name_snapshot,
           'hsn', oi.hsn_sac_code,
           'qty', oi.qty,
           'unit_paise', oi.unit_paise,
           'rate_percent', oi.tax_rate_percent,
           'taxable_paise', oi.taxable_paise,
           'cgst_paise', case when v_supply = 'inter' then 0 else oi.cgst_paise end,
           'sgst_paise', case when v_supply = 'inter' then 0 else oi.sgst_paise end,
           'igst_paise', case when v_supply = 'inter' then oi.tax_paise else oi.igst_paise end
         ) order by oi.position, oi.id), '[]'::jsonb)
    into v_lines
    from public.order_items oi where oi.order_id = o.id;

  if jsonb_array_length(v_lines) = 0 then
    raise exception 'Order has no items' using errcode = '23514';
  end if;

  if v_supply = 'inter' then
    v_cgst := 0; v_sgst := 0; v_igst := o.tax_paise;
  else
    v_cgst := o.cgst_paise; v_sgst := o.sgst_paise; v_igst := o.igst_paise;
  end if;

  insert into public.invoices (
    restaurant_id, order_id, invoice_no, fiscal_year, seq, kind,
    seller_legal_name, seller_trade_name, seller_gstin, seller_address, seller_state_code, seller_fssai,
    buyer_name, buyer_gstin, buyer_state_code, supply_type, prices_include_tax, lines,
    taxable_paise, cgst_paise, sgst_paise, igst_paise, tax_paise, round_off_paise, total_paise, footer
  ) values (
    o.restaurant_id, o.id, v_prefix || '/' || v_fy || '/' || lpad(v_seq::text, 6, '0'), v_fy, v_seq,
    case when ts.tax_scheme = 'regular' then 'tax_invoice'::public.invoice_kind else 'bill_of_supply'::public.invoice_kind end,
    coalesce(ts.legal_name, r.name), ts.trade_name, ts.gstin,
    coalesce(nullif(concat_ws(', ', ts.address_line, ts.city, ts.pincode), ''), r.name),
    ts.state_code, ts.fssai_license,
    nullif(trim(p_buyer_name), ''), v_buyer_gstin, v_buyer_state, v_supply, o.prices_include_tax, v_lines,
    o.taxable_paise, v_cgst, v_sgst, v_igst, o.tax_paise, o.round_off_paise, o.total_paise, ts.invoice_footer
  ) returning id into inv_id;

  return inv_id;
end $$;
revoke all on function public.issue_invoice(uuid, text, text, text) from public;
grant execute on function public.issue_invoice(uuid, text, text, text) to authenticated, service_role;
