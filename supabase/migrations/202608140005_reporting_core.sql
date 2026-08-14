begin;

alter table public.customers
  add column is_active boolean not null default true;

create index customers_tenant_reporting_idx
  on public.customers(barberia_id, is_active, last_visit_at desc nulls last, id);
create index sale_payments_tenant_method_idx
  on public.sale_payments(barberia_id, payment_method_id, paid_at desc);

create or replace function public.get_dashboard_metrics(
  p_barberia_id uuid,
  p_now timestamptz default now()
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_timezone text;
  v_local_date date;
  v_from timestamptz;
  v_until timestamptz;
  v_result jsonb;
begin
  if not (public.is_platform_superadmin() or public.is_barberia_admin(p_barberia_id)) then
    raise exception using errcode = '42501', message = 'REPORT_ACCESS_DENIED';
  end if;

  select timezone into v_timezone from public.barberias where id = p_barberia_id;
  if not found then
    raise exception using errcode = 'P0002', message = 'BARBERIA_NOT_FOUND';
  end if;
  v_local_date := (p_now at time zone v_timezone)::date;
  v_from := v_local_date::timestamp at time zone v_timezone;
  v_until := (v_local_date + 1)::timestamp at time zone v_timezone;

  select jsonb_build_object(
    'local_date', v_local_date,
    'timezone', v_timezone,
    'appointments_total', (select count(*) from public.appointments a where a.barberia_id = p_barberia_id and a.starts_at >= v_from and a.starts_at < v_until),
    'pending', (select count(*) from public.appointments a where a.barberia_id = p_barberia_id and a.starts_at >= v_from and a.starts_at < v_until and a.status in ('pending', 'confirmed')),
    'attended', (select count(*) from public.appointments a where a.barberia_id = p_barberia_id and a.starts_at >= v_from and a.starts_at < v_until and a.status = 'attended'),
    'sales_total', coalesce((select sum(s.total_amount) from public.sales s where s.barberia_id = p_barberia_id and s.status = 'completed' and s.sold_at >= v_from and s.sold_at < v_until), 0),
    'sales_count', (select count(*) from public.sales s where s.barberia_id = p_barberia_id and s.status = 'completed' and s.sold_at >= v_from and s.sold_at < v_until),
    'average_ticket', coalesce((select round(avg(s.total_amount), 2) from public.sales s where s.barberia_id = p_barberia_id and s.status = 'completed' and s.sold_at >= v_from and s.sold_at < v_until), 0),
    'upcoming', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', upcoming.id,
        'starts_at', upcoming.starts_at,
        'customer', upcoming.customer_name_snapshot,
        'service', upcoming.service_name_snapshot,
        'barber', upcoming.barber_name_snapshot,
        'status', upcoming.status
      ) order by upcoming.starts_at)
      from (
        select a.*
        from public.appointments a
        where a.barberia_id = p_barberia_id
          and a.starts_at >= greatest(p_now, v_from)
          and a.starts_at < v_until
          and a.status in ('pending', 'confirmed')
        order by a.starts_at
        limit 8
      ) upcoming
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

create or replace function public.get_customer_directory(
  p_barberia_id uuid,
  p_search text default null,
  p_sort text default 'last_visit',
  p_page integer default 1,
  p_page_size integer default 20
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_result jsonb;
begin
  if not (public.is_platform_superadmin() or public.is_barberia_admin(p_barberia_id)) then
    raise exception using errcode = '42501', message = 'REPORT_ACCESS_DENIED';
  end if;
  if p_sort not in ('last_visit', 'visits', 'total_spent')
    or p_page < 1 or p_page_size not between 1 and 100 then
    raise exception using errcode = '22023', message = 'INVALID_REPORT_FILTER';
  end if;

  with filtered as (
    select c.*
    from public.customers c
    where c.barberia_id = p_barberia_id
      and (
        nullif(trim(p_search), '') is null
        or lower(c.full_name) like '%' || lower(trim(p_search)) || '%'
        or (
          regexp_replace(coalesce(p_search, ''), '[^0-9]', '', 'g') <> ''
          and c.phone_key like '%' || regexp_replace(p_search, '[^0-9]', '', 'g') || '%'
        )
      )
  ), enriched as (
    select
      c.id, c.full_name, c.phone, c.notes, c.is_active,
      activity.first_visit, activity.last_visit,
      coalesce(appt.appointments_total, 0) as appointments_total,
      coalesce(appt.attended, 0) as visits,
      coalesce(appt.cancelled, 0) as cancellations,
      coalesce(appt.no_show, 0) as no_shows,
      coalesce(sales.total_spent, 0) as total_spent,
      coalesce(sales.average_ticket, 0) as average_ticket,
      habitual.barber_id as usual_barber_id,
      habitual.barber_name as usual_barber
    from filtered c
    left join lateral (
      select count(*) as appointments_total,
        count(*) filter (where a.status = 'attended') as attended,
        count(*) filter (where a.status = 'cancelled') as cancelled,
        count(*) filter (where a.status = 'no_show') as no_show
      from public.appointments a
      where a.barberia_id = c.barberia_id and a.customer_id = c.id
    ) appt on true
    left join lateral (
      select sum(s.total_amount) as total_spent, round(avg(s.total_amount), 2) as average_ticket
      from public.sales s
      where s.barberia_id = c.barberia_id and s.customer_id = c.id and s.status = 'completed'
    ) sales on true
    left join lateral (
      select min(valid_at) as first_visit, max(valid_at) as last_visit
      from (
        select a.starts_at as valid_at from public.appointments a
        where a.barberia_id = c.barberia_id and a.customer_id = c.id and a.status = 'attended'
        union all
        select s.sold_at from public.sales s
        where s.barberia_id = c.barberia_id and s.customer_id = c.id and s.status = 'completed'
      ) valid_activity
    ) activity on true
    left join lateral (
      select a.barber_id, a.barber_name_snapshot as barber_name
      from public.appointments a
      where a.barberia_id = c.barberia_id and a.customer_id = c.id and a.status = 'attended'
      group by a.barber_id, a.barber_name_snapshot
      order by count(*) desc, max(a.starts_at) desc, a.barber_name_snapshot
      limit 1
    ) habitual on true
  ), page_rows as (
    select * from enriched
    order by
      case when p_sort = 'last_visit' then last_visit end desc nulls last,
      case when p_sort = 'visits' then visits end desc,
      case when p_sort = 'total_spent' then total_spent end desc,
      full_name, id
    limit p_page_size offset (p_page - 1) * p_page_size
  )
  select jsonb_build_object(
    'page', p_page,
    'page_size', p_page_size,
    'total', (select count(*) from filtered),
    'customers', coalesce((select jsonb_agg(to_jsonb(page_rows) order by
      case when p_sort = 'last_visit' then last_visit end desc nulls last,
      case when p_sort = 'visits' then visits end desc,
      case when p_sort = 'total_spent' then total_spent end desc,
      full_name, id) from page_rows), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

create or replace function public.get_customer_detail(
  p_barberia_id uuid,
  p_customer_id uuid,
  p_page integer default 1,
  p_page_size integer default 20
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_result jsonb;
begin
  if not (public.is_platform_superadmin() or public.is_barberia_admin(p_barberia_id)) then
    raise exception using errcode = '42501', message = 'REPORT_ACCESS_DENIED';
  end if;
  if p_page < 1 or p_page_size not between 1 and 100 then
    raise exception using errcode = '22023', message = 'INVALID_REPORT_FILTER';
  end if;
  if not exists (select 1 from public.customers where barberia_id = p_barberia_id and id = p_customer_id) then
    raise exception using errcode = 'P0002', message = 'CUSTOMER_NOT_FOUND';
  end if;

  with customer_row as (
    select c.* from public.customers c where c.barberia_id = p_barberia_id and c.id = p_customer_id
  ), valid_activity as (
    select a.starts_at as happened_at from public.appointments a
    where a.barberia_id = p_barberia_id and a.customer_id = p_customer_id and a.status = 'attended'
    union all
    select s.sold_at from public.sales s
    where s.barberia_id = p_barberia_id and s.customer_id = p_customer_id and s.status = 'completed'
  ), history as (
    select
      a.starts_at as happened_at, 'appointment'::text as event_type, a.id as appointment_id,
      a.appointment_number, a.service_name_snapshot as service, a.barber_name_snapshot as barber,
      a.status::text as appointment_status, a.price_snapshot as appointment_value,
      s.id as sale_id, s.sale_number, s.total_amount as sale_total, s.status::text as sale_status,
      coalesce((select jsonb_agg(jsonb_build_object('kind', i.kind, 'name', i.name_snapshot, 'quantity', i.quantity, 'unit_price', i.unit_price, 'total', i.total_amount) order by i.line_number) from public.sale_items i where i.barberia_id = s.barberia_id and i.sale_id = s.id), '[]'::jsonb) as items,
      coalesce((select jsonb_agg(jsonb_build_object('method', p.payment_method_name_snapshot, 'amount', p.amount, 'reference', p.reference) order by p.paid_at, p.id) from public.sale_payments p where p.barberia_id = s.barberia_id and p.sale_id = s.id), '[]'::jsonb) as payments
    from public.appointments a
    left join public.sales s on s.barberia_id = a.barberia_id and s.appointment_id = a.id
    where a.barberia_id = p_barberia_id and a.customer_id = p_customer_id
    union all
    select
      s.sold_at, 'manual_sale', null, null, null, s.barber_name_snapshot, null, null,
      s.id, s.sale_number, s.total_amount, s.status::text,
      coalesce((select jsonb_agg(jsonb_build_object('kind', i.kind, 'name', i.name_snapshot, 'quantity', i.quantity, 'unit_price', i.unit_price, 'total', i.total_amount) order by i.line_number) from public.sale_items i where i.barberia_id = s.barberia_id and i.sale_id = s.id), '[]'::jsonb),
      coalesce((select jsonb_agg(jsonb_build_object('method', p.payment_method_name_snapshot, 'amount', p.amount, 'reference', p.reference) order by p.paid_at, p.id) from public.sale_payments p where p.barberia_id = s.barberia_id and p.sale_id = s.id), '[]'::jsonb)
    from public.sales s
    where s.barberia_id = p_barberia_id and s.customer_id = p_customer_id and s.appointment_id is null
  ), page_rows as (
    select * from history order by happened_at desc, coalesce(sale_id, appointment_id) limit p_page_size offset (p_page - 1) * p_page_size
  )
  select jsonb_build_object(
    'customer', (select jsonb_build_object('id', c.id, 'name', c.full_name, 'phone', c.phone, 'notes', c.notes, 'is_active', c.is_active, 'first_visit', (select min(happened_at) from valid_activity), 'last_visit', (select max(happened_at) from valid_activity)) from customer_row c),
    'metrics', jsonb_build_object(
      'visits', (select count(*) from public.appointments a where a.barberia_id = p_barberia_id and a.customer_id = p_customer_id and a.status = 'attended'),
      'total_spent', coalesce((select sum(s.total_amount) from public.sales s where s.barberia_id = p_barberia_id and s.customer_id = p_customer_id and s.status = 'completed'), 0),
      'average_ticket', coalesce((select round(avg(s.total_amount), 2) from public.sales s where s.barberia_id = p_barberia_id and s.customer_id = p_customer_id and s.status = 'completed'), 0),
      'cancellations', (select count(*) from public.appointments a where a.barberia_id = p_barberia_id and a.customer_id = p_customer_id and a.status = 'cancelled'),
      'no_shows', (select count(*) from public.appointments a where a.barberia_id = p_barberia_id and a.customer_id = p_customer_id and a.status = 'no_show')
    ),
    'page', p_page,
    'page_size', p_page_size,
    'total_events', (select count(*) from history),
    'history', coalesce((select jsonb_agg(to_jsonb(page_rows) order by happened_at desc) from page_rows), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

create or replace function public.get_business_report(
  p_barberia_id uuid,
  p_from date,
  p_to date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_timezone text;
  v_from timestamptz;
  v_until timestamptz;
  v_result jsonb;
begin
  if not (public.is_platform_superadmin() or public.is_barberia_admin(p_barberia_id)) then
    raise exception using errcode = '42501', message = 'REPORT_ACCESS_DENIED';
  end if;
  if p_from is null or p_to is null or p_from > p_to or p_to - p_from > 731 then
    raise exception using errcode = '22023', message = 'INVALID_REPORT_PERIOD';
  end if;
  select timezone into v_timezone from public.barberias where id = p_barberia_id;
  if not found then raise exception using errcode = 'P0002', message = 'BARBERIA_NOT_FOUND'; end if;
  v_from := p_from::timestamp at time zone v_timezone;
  v_until := (p_to + 1)::timestamp at time zone v_timezone;

  with report_sales as (
    select s.* from public.sales s where s.barberia_id = p_barberia_id and s.status = 'completed' and s.sold_at >= v_from and s.sold_at < v_until
  ), report_appointments as (
    select a.* from public.appointments a where a.barberia_id = p_barberia_id and a.starts_at >= v_from and a.starts_at < v_until
  ), report_items as (
    select i.*, s.sold_at, s.total_amount as sale_total from public.sale_items i join report_sales s on s.id = i.sale_id and s.barberia_id = i.barberia_id
  ), service_totals as (
    select sum(i.total_amount) as total from report_items i where i.kind = 'service'
  ), valid_activity as (
    select a.customer_id, a.starts_at as happened_at from public.appointments a where a.barberia_id = p_barberia_id and a.status = 'attended'
    union
    select s.customer_id, s.sold_at from public.sales s where s.barberia_id = p_barberia_id and s.status = 'completed' and s.customer_id is not null
  ), customer_activity as (
    select customer_id, min(happened_at) as first_at,
      bool_or(happened_at >= v_from and happened_at < v_until) as active_in_period,
      bool_or(happened_at < v_from) as active_before
    from valid_activity group by customer_id
  ), trend as (
    select
      case when p_to - p_from <= 1 then date_trunc('hour', s.sold_at at time zone v_timezone)
           when p_to - p_from <= 62 then date_trunc('day', s.sold_at at time zone v_timezone)
           else date_trunc('month', s.sold_at at time zone v_timezone) end as bucket,
      sum(s.total_amount) as total, count(*) as sales_count
    from report_sales s group by 1
  ), top_services as (
    select i.service_id, i.name_snapshot as name, sum(i.quantity) as quantity, sum(i.total_amount) as revenue,
      round(100 * sum(i.total_amount) / nullif((select total from service_totals), 0), 1) as percentage
    from report_items i where i.kind = 'service'
    group by i.service_id, i.name_snapshot order by revenue desc, quantity desc, name limit 10
  ), top_products as (
    select i.product_id, i.name_snapshot as name, sum(i.quantity) as quantity, sum(i.total_amount) as revenue
    from report_items i where i.kind = 'product'
    group by i.product_id, i.name_snapshot order by revenue desc, quantity desc, name limit 10
  ), barber_appointments as (
    select b.id, b.name,
      count(a.id) as assigned,
      count(a.id) filter (where a.status = 'attended') as attended,
      count(a.id) filter (where a.status = 'cancelled') as cancelled,
      count(a.id) filter (where a.status = 'no_show') as no_shows
    from public.barbers b left join report_appointments a on a.barber_id = b.id and a.barberia_id = b.barberia_id
    where b.barberia_id = p_barberia_id group by b.id, b.name
  ), barber_sales as (
    select i.barber_id, sum(i.quantity) as services, sum(i.total_amount) as service_revenue,
      count(distinct i.sale_id) as service_sales
    from report_items i where i.kind = 'service' group by i.barber_id
  ), barber_report as (
    select a.id, a.name, a.assigned, a.attended, a.cancelled, a.no_shows,
      coalesce(s.services, 0) as services, coalesce(s.service_revenue, 0) as service_revenue,
      case when coalesce(s.service_sales, 0) = 0 then 0 else round(s.service_revenue / s.service_sales, 2) end as average_service_ticket,
      case when a.assigned = 0 then 0 else round(100.0 * a.attended / a.assigned, 1) end as attendance_percentage
    from barber_appointments a left join barber_sales s on s.barber_id = a.id
    order by service_revenue desc, attended desc, name
  ), payment_report as (
    select coalesce(pm.code, 'otro') as code, p.payment_method_name_snapshot as name,
      count(*) as operations, sum(p.amount) as total
    from public.sale_payments p join report_sales s on s.id = p.sale_id and s.barberia_id = p.barberia_id
    left join public.payment_methods pm on pm.barberia_id = p.barberia_id and pm.id = p.payment_method_id
    group by coalesce(pm.code, 'otro'), p.payment_method_name_snapshot order by total desc
  )
  select jsonb_build_object(
    'period', jsonb_build_object('from', p_from, 'to', p_to, 'timezone', v_timezone, 'granularity', case when p_to - p_from <= 1 then 'hour' when p_to - p_from <= 62 then 'day' else 'month' end),
    'sales', jsonb_build_object(
      'total', coalesce((select sum(total_amount) from report_sales), 0),
      'count', (select count(*) from report_sales),
      'average_ticket', coalesce((select round(avg(total_amount), 2) from report_sales), 0),
      'services_sold', coalesce((select sum(quantity) from report_items where kind = 'service'), 0),
      'products_sold', coalesce((select sum(quantity) from report_items where kind = 'product'), 0)
    ),
    'appointments', jsonb_build_object(
      'total', (select count(*) from report_appointments),
      'attended', (select count(*) from report_appointments where status = 'attended'),
      'cancelled', (select count(*) from report_appointments where status = 'cancelled'),
      'cancellation_percentage', coalesce((select round(100.0 * count(*) filter (where status = 'cancelled') / nullif(count(*), 0), 1) from report_appointments), 0),
      'no_shows', (select count(*) from report_appointments where status = 'no_show'),
      'no_show_percentage', coalesce((select round(100.0 * count(*) filter (where status = 'no_show') / nullif(count(*), 0), 1) from report_appointments), 0)
    ),
    'customers', jsonb_build_object(
      'new', (select count(*) from customer_activity where active_in_period and first_at >= v_from and first_at < v_until),
      'recurring', (select count(*) from customer_activity where active_in_period and active_before),
      'retention_returned', (select count(*) from customer_activity where active_in_period and active_before),
      'retention_eligible', (select count(*) from customer_activity where active_before)
    ),
    'trend', coalesce((select jsonb_agg(jsonb_build_object('bucket', bucket, 'total', total, 'sales_count', sales_count) order by bucket) from trend), '[]'::jsonb),
    'top_services', coalesce((select jsonb_agg(to_jsonb(top_services) order by revenue desc, quantity desc, name) from top_services), '[]'::jsonb),
    'top_products', coalesce((select jsonb_agg(to_jsonb(top_products) order by revenue desc, quantity desc, name) from top_products), '[]'::jsonb),
    'barbers', coalesce((select jsonb_agg(to_jsonb(barber_report) order by service_revenue desc, attended desc, name) from barber_report), '[]'::jsonb),
    'payments', coalesce((select jsonb_agg(to_jsonb(payment_report) order by total desc, name) from payment_report), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

create or replace function public.get_sales_history(
  p_barberia_id uuid,
  p_from date,
  p_to date,
  p_search text default null,
  p_customer_id uuid default null,
  p_barber_id uuid default null,
  p_payment_method_id uuid default null,
  p_page integer default 1,
  p_page_size integer default 20
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_timezone text;
  v_from timestamptz;
  v_until timestamptz;
  v_result jsonb;
begin
  if not (public.is_platform_superadmin() or public.is_barberia_admin(p_barberia_id)) then
    raise exception using errcode = '42501', message = 'REPORT_ACCESS_DENIED';
  end if;
  if p_from is null or p_to is null or p_from > p_to or p_to - p_from > 731 or p_page < 1 or p_page_size not between 1 and 100 then
    raise exception using errcode = '22023', message = 'INVALID_REPORT_FILTER';
  end if;
  select timezone into v_timezone from public.barberias where id = p_barberia_id;
  if not found then raise exception using errcode = 'P0002', message = 'BARBERIA_NOT_FOUND'; end if;
  v_from := p_from::timestamp at time zone v_timezone;
  v_until := (p_to + 1)::timestamp at time zone v_timezone;

  with filtered as (
    select s.* from public.sales s
    where s.barberia_id = p_barberia_id and s.sold_at >= v_from and s.sold_at < v_until
      and (nullif(trim(p_search), '') is null or lower(s.sale_number) like '%' || lower(trim(p_search)) || '%' or lower(coalesce(s.customer_name_snapshot, '')) like '%' || lower(trim(p_search)) || '%')
      and (p_customer_id is null or s.customer_id = p_customer_id)
      and (p_barber_id is null or s.barber_id = p_barber_id)
      and (p_payment_method_id is null or exists (select 1 from public.sale_payments p where p.barberia_id = s.barberia_id and p.sale_id = s.id and p.payment_method_id = p_payment_method_id))
  ), page_rows as (
    select * from filtered order by sold_at desc, id limit p_page_size offset (p_page - 1) * p_page_size
  ), rendered as (
    select s.id, s.sale_number, s.sold_at, s.customer_id, s.customer_name_snapshot as customer,
      s.barber_id, s.barber_name_snapshot as barber, s.total_amount as total, s.status::text,
      s.appointment_id, case when s.appointment_id is null then 'manual' else 'appointment' end as origin,
      coalesce((select jsonb_agg(jsonb_build_object('kind', i.kind, 'name', i.name_snapshot, 'quantity', i.quantity, 'total', i.total_amount) order by i.line_number) from public.sale_items i where i.barberia_id = s.barberia_id and i.sale_id = s.id), '[]'::jsonb) as items,
      coalesce((select jsonb_agg(jsonb_build_object('id', p.payment_method_id, 'method', p.payment_method_name_snapshot, 'amount', p.amount) order by p.paid_at, p.id) from public.sale_payments p where p.barberia_id = s.barberia_id and p.sale_id = s.id), '[]'::jsonb) as payments
    from page_rows s
  )
  select jsonb_build_object('page', p_page, 'page_size', p_page_size, 'total', (select count(*) from filtered), 'sales', coalesce((select jsonb_agg(to_jsonb(rendered) order by sold_at desc) from rendered), '[]'::jsonb)) into v_result;
  return v_result;
end;
$$;

create or replace function public.get_sale_detail(
  p_barberia_id uuid,
  p_sale_id uuid
)
returns jsonb
language plpgsql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_result jsonb;
begin
  if not (public.is_platform_superadmin() or public.is_barberia_admin(p_barberia_id)) then
    raise exception using errcode = '42501', message = 'REPORT_ACCESS_DENIED';
  end if;
  select jsonb_build_object(
    'id', s.id, 'sale_number', s.sale_number, 'status', s.status, 'sold_at', s.sold_at,
    'barberia', b.name, 'timezone', b.timezone, 'currency', b.currency,
    'customer', s.customer_name_snapshot, 'customer_phone', s.customer_phone_snapshot,
    'barber', s.barber_name_snapshot, 'appointment_id', s.appointment_id,
    'appointment_number', a.appointment_number, 'origin', case when s.appointment_id is null then 'manual' else 'appointment' end,
    'subtotal', s.subtotal_amount, 'discount', s.discount_amount, 'total', s.total_amount,
    'notes', s.notes,
    'items', coalesce((select jsonb_agg(jsonb_build_object('kind', i.kind, 'name', i.name_snapshot, 'quantity', i.quantity, 'unit_price', i.unit_price, 'subtotal', i.total_amount, 'barber', ib.name) order by i.line_number) from public.sale_items i left join public.barbers ib on ib.barberia_id = i.barberia_id and ib.id = i.barber_id where i.barberia_id = s.barberia_id and i.sale_id = s.id), '[]'::jsonb),
    'payments', coalesce((select jsonb_agg(jsonb_build_object('method', p.payment_method_name_snapshot, 'amount', p.amount, 'reference', p.reference, 'paid_at', p.paid_at) order by p.paid_at, p.id) from public.sale_payments p where p.barberia_id = s.barberia_id and p.sale_id = s.id), '[]'::jsonb)
  ) into v_result
  from public.sales s
  join public.barberias b on b.id = s.barberia_id
  left join public.appointments a on a.barberia_id = s.barberia_id and a.id = s.appointment_id
  where s.barberia_id = p_barberia_id and s.id = p_sale_id;
  if v_result is null then raise exception using errcode = 'P0002', message = 'SALE_NOT_FOUND'; end if;
  return v_result;
end;
$$;

revoke all on function public.get_dashboard_metrics(uuid, timestamptz) from public;
revoke all on function public.get_customer_directory(uuid, text, text, integer, integer) from public;
revoke all on function public.get_customer_detail(uuid, uuid, integer, integer) from public;
revoke all on function public.get_business_report(uuid, date, date) from public;
revoke all on function public.get_sales_history(uuid, date, date, text, uuid, uuid, uuid, integer, integer) from public;
revoke all on function public.get_sale_detail(uuid, uuid) from public;

grant execute on function public.get_dashboard_metrics(uuid, timestamptz) to authenticated, service_role;
grant execute on function public.get_customer_directory(uuid, text, text, integer, integer) to authenticated, service_role;
grant execute on function public.get_customer_detail(uuid, uuid, integer, integer) to authenticated, service_role;
grant execute on function public.get_business_report(uuid, date, date) to authenticated, service_role;
grant execute on function public.get_sales_history(uuid, date, date, text, uuid, uuid, uuid, integer, integer) to authenticated, service_role;
grant execute on function public.get_sale_detail(uuid, uuid) to authenticated, service_role;

commit;
