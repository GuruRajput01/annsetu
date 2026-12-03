-- 0007: application functions. All are SECURITY DEFINER with a fixed search_path and explicit
-- permission checks inside, and EXECUTE is granted only to the roles that need them.

-- Onboarding: a signed-in user creates a restaurant and becomes its owner.
-- GST starts as "unregistered" (no tax) until the owner configures tax settings and rates.
create function public.create_restaurant(p_name text, p_slug text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  uid uuid := auth.uid();
  rid uuid;
begin
  if uid is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if (select count(*) from public.memberships where user_id = uid and role = 'owner') >= 5 then
    raise exception 'Restaurant limit reached for this account' using errcode = '54000';
  end if;
  insert into public.restaurants (name, slug) values (trim(p_name), lower(trim(p_slug))) returning id into rid;
  insert into public.restaurant_settings (restaurant_id) values (rid);
  insert into public.restaurant_tax_settings (restaurant_id) values (rid);
  insert into public.memberships (user_id, restaurant_id, role) values (uid, rid, 'owner');
  return rid;
end $$;
revoke all on function public.create_restaurant(text, text) from public;
grant execute on function public.create_restaurant(text, text) to authenticated;

-- QR scan: turn (slug, token) into the restaurant/table context, WITHOUT exposing the tables list.
-- Returns zero rows for a wrong token, inactive table or inactive restaurant.
create function public.resolve_table(p_slug text, p_token text)
returns table (
  restaurant_id    uuid,
  restaurant_name  text,
  currency         text,
  table_id         uuid,
  table_label      text,
  payment_mode     public.payment_mode,
  accepting_orders boolean
)
language sql stable security definer set search_path = public as $$
  select r.id, r.name, r.currency::text, t.id, t.label, s.payment_mode, s.accepting_orders
  from public.dining_tables t
  join public.restaurants r on r.id = t.restaurant_id
  join public.restaurant_settings s on s.restaurant_id = r.id
  where r.slug = p_slug and t.qr_token = p_token and t.active and r.is_active
$$;
revoke all on function public.resolve_table(text, text) from public;
grant execute on function public.resolve_table(text, text) to anon, authenticated, service_role;

-- Replace a table's QR token (e.g. if a printed QR leaks). The old QR stops working immediately.
create function public.rotate_table_token(p_table_id uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
  rid uuid;
  tok text;
begin
  select restaurant_id into rid from public.dining_tables where id = p_table_id;
  if not found then
    raise exception 'Table not found' using errcode = 'P0002';
  end if;
  if auth.uid() is not null
     and not public.is_member(rid, array['owner','manager']::public.member_role[]) then
    raise exception 'Only owners and managers can rotate QR codes' using errcode = '42501';
  end if;
  update public.dining_tables set qr_token = public.new_token() where id = p_table_id returning qr_token into tok;
  return tok;
end $$;
revoke all on function public.rotate_table_token(uuid) from public;
grant execute on function public.rotate_table_token(uuid) to authenticated, service_role;

-- GST report: tax collected per rate (and HSN/SAC), from issued invoices, in the restaurant's local dates.
create function public.tax_summary_report(p_restaurant_id uuid, p_from date, p_to date)
returns table (
  rate_percent  numeric,
  hsn_sac_code  text,
  taxable_paise bigint,
  cgst_paise    bigint,
  sgst_paise    bigint,
  igst_paise    bigint,
  tax_paise     bigint,
  line_count    bigint
)
language plpgsql stable security definer set search_path = public as $$
declare
  tz text;
begin
  if auth.uid() is not null
     and not public.is_member(p_restaurant_id, array['owner','manager']::public.member_role[]) then
    raise exception 'Only owners and managers can view tax reports' using errcode = '42501';
  end if;
  select timezone into tz from public.restaurants where id = p_restaurant_id;

  return query
  select (l.value ->> 'rate_percent')::numeric,
         l.value ->> 'hsn',
         sum((l.value ->> 'taxable_paise')::bigint)::bigint,
         sum((l.value ->> 'cgst_paise')::bigint)::bigint,
         sum((l.value ->> 'sgst_paise')::bigint)::bigint,
         sum((l.value ->> 'igst_paise')::bigint)::bigint,
         sum((l.value ->> 'cgst_paise')::bigint + (l.value ->> 'sgst_paise')::bigint + (l.value ->> 'igst_paise')::bigint)::bigint,
         count(*)::bigint
  from public.invoices i
  cross join lateral jsonb_array_elements(i.lines) as l(value)
  where i.restaurant_id = p_restaurant_id
    and (i.issued_at at time zone coalesce(tz, 'Asia/Kolkata'))::date between p_from and p_to
  group by 1, 2
  order by 1, 2;
end $$;
revoke all on function public.tax_summary_report(uuid, date, date) from public;
grant execute on function public.tax_summary_report(uuid, date, date) to authenticated, service_role;
