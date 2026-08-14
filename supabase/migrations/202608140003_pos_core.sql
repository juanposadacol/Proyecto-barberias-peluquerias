begin;

create type public.sale_status as enum ('completed', 'voided');
create type public.sale_item_kind as enum ('service', 'product');

create table public.products (
  id uuid primary key default gen_random_uuid(),
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  sku text,
  name text not null check (char_length(name) between 2 and 120),
  description text,
  price numeric(16,2) not null check (price >= 0),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_identity_uq unique (barberia_id, id),
  constraint products_sku_uq unique (barberia_id, sku),
  constraint products_sku_check check (sku is null or char_length(trim(sku)) between 1 and 40)
);

create index products_tenant_active_idx
  on public.products(barberia_id, is_active, sort_order, name);

create table public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  code text not null check (code ~ '^[a-z][a-z0-9_]{1,39}$'),
  name text not null check (char_length(name) between 2 and 80),
  requires_reference boolean not null default false,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payment_methods_identity_uq unique (barberia_id, id),
  constraint payment_methods_code_uq unique (barberia_id, code)
);

create index payment_methods_tenant_active_idx
  on public.payment_methods(barberia_id, is_active, sort_order);

create table public.sales (
  id uuid primary key default gen_random_uuid(),
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  sale_number text not null,
  idempotency_key uuid not null,
  request_fingerprint text not null,
  appointment_id uuid,
  customer_id uuid,
  barber_id uuid,
  customer_name_snapshot text,
  customer_phone_snapshot text,
  barber_name_snapshot text,
  subtotal_amount numeric(16,2) not null default 0 check (subtotal_amount >= 0),
  discount_amount numeric(16,2) not null default 0 check (discount_amount >= 0),
  total_amount numeric(16,2) not null default 0 check (total_amount >= 0),
  status public.sale_status not null default 'completed',
  notes text,
  sold_at timestamptz not null default now(),
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint sales_identity_uq unique (barberia_id, id),
  constraint sales_number_uq unique (barberia_id, sale_number),
  constraint sales_idempotency_uq unique (barberia_id, idempotency_key),
  constraint sales_appointment_uq unique (barberia_id, appointment_id),
  constraint sales_appointment_fk foreign key (barberia_id, appointment_id)
    references public.appointments(barberia_id, id) on delete restrict,
  constraint sales_customer_fk foreign key (barberia_id, customer_id)
    references public.customers(barberia_id, id) on delete restrict,
  constraint sales_barber_fk foreign key (barberia_id, barber_id)
    references public.barbers(barberia_id, id) on delete restrict,
  constraint sales_amounts_check check (
    discount_amount <= subtotal_amount
    and total_amount = subtotal_amount - discount_amount
  )
);

create index sales_tenant_date_idx
  on public.sales(barberia_id, sold_at desc, status);
create index sales_tenant_customer_idx
  on public.sales(barberia_id, customer_id, sold_at desc)
  where customer_id is not null;
create index sales_tenant_barber_idx
  on public.sales(barberia_id, barber_id, sold_at desc)
  where barber_id is not null;

create table public.sale_items (
  id uuid primary key default gen_random_uuid(),
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  sale_id uuid not null,
  line_number smallint not null check (line_number between 1 and 100),
  kind public.sale_item_kind not null,
  service_id uuid,
  product_id uuid,
  barber_id uuid,
  name_snapshot text not null,
  quantity integer not null check (quantity between 1 and 100),
  unit_price numeric(16,2) not null check (unit_price >= 0),
  total_amount numeric(16,2) generated always as (quantity * unit_price) stored,
  created_at timestamptz not null default now(),
  constraint sale_items_identity_uq unique (barberia_id, id),
  constraint sale_items_line_uq unique (barberia_id, sale_id, line_number),
  constraint sale_items_sale_fk foreign key (barberia_id, sale_id)
    references public.sales(barberia_id, id) on delete restrict,
  constraint sale_items_service_fk foreign key (barberia_id, service_id)
    references public.services(barberia_id, id) on delete restrict,
  constraint sale_items_product_fk foreign key (barberia_id, product_id)
    references public.products(barberia_id, id) on delete restrict,
  constraint sale_items_barber_fk foreign key (barberia_id, barber_id)
    references public.barbers(barberia_id, id) on delete restrict,
  constraint sale_items_source_check check (
    (kind = 'service' and service_id is not null and product_id is null and barber_id is not null)
    or (kind = 'product' and product_id is not null and service_id is null)
  )
);

create index sale_items_tenant_sale_idx
  on public.sale_items(barberia_id, sale_id, line_number);
create index sale_items_tenant_service_idx
  on public.sale_items(barberia_id, service_id)
  where service_id is not null;
create index sale_items_tenant_product_idx
  on public.sale_items(barberia_id, product_id)
  where product_id is not null;

create table public.sale_payments (
  id uuid primary key default gen_random_uuid(),
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  sale_id uuid not null,
  payment_method_id uuid not null,
  payment_method_name_snapshot text not null,
  amount numeric(16,2) not null check (amount > 0),
  reference text,
  recorded_by uuid not null references public.profiles(id) on delete restrict,
  paid_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  constraint sale_payments_identity_uq unique (barberia_id, id),
  constraint sale_payments_sale_fk foreign key (barberia_id, sale_id)
    references public.sales(barberia_id, id) on delete restrict,
  constraint sale_payments_method_fk foreign key (barberia_id, payment_method_id)
    references public.payment_methods(barberia_id, id) on delete restrict
);

create index sale_payments_tenant_sale_idx
  on public.sale_payments(barberia_id, sale_id, paid_at);

create or replace function public.seed_default_payment_methods()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  insert into public.payment_methods (barberia_id, code, name, sort_order)
  values
    (new.id, 'efectivo', 'Efectivo', 1),
    (new.id, 'nequi', 'Nequi', 2),
    (new.id, 'daviplata', 'Daviplata', 3),
    (new.id, 'transferencia', 'Transferencia', 4),
    (new.id, 'tarjeta', 'Tarjeta', 5),
    (new.id, 'otro', 'Otro', 6)
  on conflict (barberia_id, code) do nothing;
  return new;
end;
$$;

insert into public.payment_methods (barberia_id, code, name, sort_order)
select b.id, defaults.code, defaults.name, defaults.sort_order
from public.barberias b
cross join (values
  ('efectivo', 'Efectivo', 1),
  ('nequi', 'Nequi', 2),
  ('daviplata', 'Daviplata', 3),
  ('transferencia', 'Transferencia', 4),
  ('tarjeta', 'Tarjeta', 5),
  ('otro', 'Otro', 6)
) as defaults(code, name, sort_order)
on conflict (barberia_id, code) do nothing;

create trigger barberias_seed_payment_methods
after insert on public.barberias
for each row execute function public.seed_default_payment_methods();

create or replace function public.sale_result_json(p_sale_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select jsonb_build_object(
    'sale_id', sale.id,
    'sale_number', sale.sale_number,
    'appointment_id', sale.appointment_id,
    'customer_id', sale.customer_id,
    'barber_id', sale.barber_id,
    'subtotal', sale.subtotal_amount,
    'discount', sale.discount_amount,
    'total', sale.total_amount,
    'status', sale.status,
    'sold_at', sale.sold_at,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'kind', item.kind,
        'name', item.name_snapshot,
        'quantity', item.quantity,
        'unit_price', item.unit_price,
        'total', item.total_amount
      ) order by item.line_number)
      from public.sale_items item
      where item.barberia_id = sale.barberia_id and item.sale_id = sale.id
    ), '[]'::jsonb),
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'method', payment.payment_method_name_snapshot,
        'amount', payment.amount,
        'reference', payment.reference,
        'paid_at', payment.paid_at
      ) order by payment.paid_at, payment.id)
      from public.sale_payments payment
      where payment.barberia_id = sale.barberia_id and payment.sale_id = sale.id
    ), '[]'::jsonb)
  )
  from public.sales sale
  where sale.id = p_sale_id
    and (
      public.is_platform_superadmin()
      or public.is_barberia_admin(sale.barberia_id)
    );
$$;

create or replace function public.create_sale(
  p_barberia_id uuid,
  p_idempotency_key uuid,
  p_payment_method_id uuid,
  p_items jsonb default '[]'::jsonb,
  p_appointment_id uuid default null,
  p_customer_id uuid default null,
  p_barber_id uuid default null,
  p_discount numeric default 0,
  p_reference text default null,
  p_notes text default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_sale_id uuid;
  v_existing public.sales%rowtype;
  v_appointment public.appointments%rowtype;
  v_customer public.customers%rowtype;
  v_barber public.barbers%rowtype;
  v_method public.payment_methods%rowtype;
  v_service public.services%rowtype;
  v_product public.products%rowtype;
  v_item jsonb;
  v_kind text;
  v_source_id uuid;
  v_quantity integer;
  v_line smallint := 0;
  v_subtotal numeric(16,2) := 0;
  v_discount numeric(16,2) := round(coalesce(p_discount, 0), 2);
  v_total numeric(16,2);
  v_fingerprint text;
  v_result jsonb;
begin
  if not public.is_barberia_admin(p_barberia_id) then
    raise exception using errcode = '42501', message = 'SALE_ACCESS_DENIED';
  end if;
  if p_idempotency_key is null or p_payment_method_id is null then
    raise exception using errcode = '22023', message = 'SALE_REQUIRED_FIELDS';
  end if;
  if jsonb_typeof(coalesce(p_items, '[]'::jsonb)) <> 'array'
    or jsonb_array_length(coalesce(p_items, '[]'::jsonb)) > 50 then
    raise exception using errcode = '22023', message = 'INVALID_SALE_ITEMS';
  end if;
  if v_discount < 0 then
    raise exception using errcode = '22023', message = 'INVALID_DISCOUNT';
  end if;

  v_fingerprint := encode(extensions.digest(convert_to(
    jsonb_build_object(
      'barberia_id', p_barberia_id,
      'payment_method_id', p_payment_method_id,
      'items', coalesce(p_items, '[]'::jsonb),
      'appointment_id', p_appointment_id,
      'customer_id', p_customer_id,
      'barber_id', p_barber_id,
      'discount', v_discount,
      'reference', nullif(trim(p_reference), '')
    )::text,
    'UTF8'
  ), 'sha256'), 'hex');

  select * into v_existing
  from public.sales
  where barberia_id = p_barberia_id and idempotency_key = p_idempotency_key;
  if found then
    if v_existing.request_fingerprint <> v_fingerprint then
      raise exception using errcode = '22023', message = 'IDEMPOTENCY_KEY_REUSED';
    end if;
    v_result := public.sale_result_json(v_existing.id);
    return v_result || jsonb_build_object('idempotent_replay', true);
  end if;

  select * into v_method
  from public.payment_methods
  where barberia_id = p_barberia_id
    and id = p_payment_method_id
    and is_active;
  if not found then
    raise exception using errcode = '22023', message = 'PAYMENT_METHOD_NOT_AVAILABLE';
  end if;
  if v_method.requires_reference and nullif(trim(p_reference), '') is null then
    raise exception using errcode = '22023', message = 'PAYMENT_REFERENCE_REQUIRED';
  end if;

  if p_appointment_id is not null then
    select * into v_appointment
    from public.appointments
    where barberia_id = p_barberia_id and id = p_appointment_id
    for update;
    if not found then
      raise exception using errcode = 'P0002', message = 'APPOINTMENT_NOT_FOUND';
    end if;
    if v_appointment.status <> 'attended' then
      raise exception using errcode = '22023', message = 'APPOINTMENT_NOT_ATTENDED';
    end if;
    if exists (
      select 1
      from public.sales existing_sale
      where existing_sale.barberia_id = p_barberia_id
        and existing_sale.appointment_id = p_appointment_id
    ) then
      raise exception using errcode = '22023', message = 'APPOINTMENT_ALREADY_SOLD';
    end if;
    p_customer_id := v_appointment.customer_id;
    p_barber_id := v_appointment.barber_id;
  end if;

  if p_customer_id is not null then
    select * into v_customer
    from public.customers
    where barberia_id = p_barberia_id and id = p_customer_id;
    if not found then
      raise exception using errcode = '22023', message = 'CUSTOMER_NOT_AVAILABLE';
    end if;
  end if;

  if p_barber_id is not null then
    select * into v_barber
    from public.barbers
    where barberia_id = p_barberia_id and id = p_barber_id and is_active;
    if not found then
      raise exception using errcode = '22023', message = 'BARBER_NOT_AVAILABLE';
    end if;
  end if;

  v_sale_id := gen_random_uuid();
  insert into public.sales (
    id, barberia_id, sale_number, idempotency_key, request_fingerprint,
    appointment_id, customer_id, barber_id, customer_name_snapshot,
    customer_phone_snapshot, barber_name_snapshot,
    notes, created_by
  ) values (
    v_sale_id,
    p_barberia_id,
    'VTA-' || lpad(public.next_barberia_counter(p_barberia_id, 'sales')::text, 8, '0'),
    p_idempotency_key,
    v_fingerprint,
    p_appointment_id,
    p_customer_id,
    p_barber_id,
    case when p_customer_id is not null then v_customer.full_name end,
    case when p_customer_id is not null then v_customer.phone_key end,
    case when p_barber_id is not null then v_barber.name end,
    nullif(trim(p_notes), ''),
    auth.uid()
  );

  if p_appointment_id is not null then
    v_line := v_line + 1;
    insert into public.sale_items (
      barberia_id, sale_id, line_number, kind, service_id, barber_id,
      name_snapshot, quantity, unit_price
    ) values (
      p_barberia_id, v_sale_id, v_line, 'service', v_appointment.service_id,
      v_appointment.barber_id, v_appointment.service_name_snapshot, 1,
      v_appointment.price_snapshot
    );
    v_subtotal := v_subtotal + v_appointment.price_snapshot;
  end if;

  for v_item in select value from jsonb_array_elements(coalesce(p_items, '[]'::jsonb))
  loop
    v_kind := v_item ->> 'kind';
    begin
      v_source_id := (v_item ->> 'id')::uuid;
      v_quantity := coalesce((v_item ->> 'quantity')::integer, 1);
    exception when others then
      raise exception using errcode = '22023', message = 'INVALID_SALE_ITEM';
    end;
    if v_quantity not between 1 and 100 then
      raise exception using errcode = '22023', message = 'INVALID_SALE_ITEM_QUANTITY';
    end if;

    v_line := v_line + 1;
    if v_kind = 'service' then
      if p_barber_id is null then
        raise exception using errcode = '22023', message = 'BARBER_REQUIRED_FOR_SERVICE';
      end if;
      select * into v_service
      from public.services
      where barberia_id = p_barberia_id and id = v_source_id and is_active;
      if not found then
        raise exception using errcode = '22023', message = 'SERVICE_NOT_AVAILABLE';
      end if;
      if not exists (
        select 1
        from public.barber_services assignment
        where assignment.barberia_id = p_barberia_id
          and assignment.barber_id = p_barber_id
          and assignment.service_id = v_service.id
          and assignment.is_active
      ) then
        raise exception using errcode = '22023', message = 'BARBER_SERVICE_NOT_AVAILABLE';
      end if;
      insert into public.sale_items (
        barberia_id, sale_id, line_number, kind, service_id, barber_id,
        name_snapshot, quantity, unit_price
      ) values (
        p_barberia_id, v_sale_id, v_line, 'service', v_service.id, p_barber_id,
        v_service.name, v_quantity, v_service.price
      );
      v_subtotal := v_subtotal + (v_quantity * v_service.price);
    elsif v_kind = 'product' then
      select * into v_product
      from public.products
      where barberia_id = p_barberia_id and id = v_source_id and is_active;
      if not found then
        raise exception using errcode = '22023', message = 'PRODUCT_NOT_AVAILABLE';
      end if;
      insert into public.sale_items (
        barberia_id, sale_id, line_number, kind, product_id, barber_id,
        name_snapshot, quantity, unit_price
      ) values (
        p_barberia_id, v_sale_id, v_line, 'product', v_product.id, p_barber_id,
        v_product.name, v_quantity, v_product.price
      );
      v_subtotal := v_subtotal + (v_quantity * v_product.price);
    else
      raise exception using errcode = '22023', message = 'INVALID_SALE_ITEM_KIND';
    end if;
  end loop;

  if v_line = 0 then
    raise exception using errcode = '22023', message = 'SALE_REQUIRES_ITEMS';
  end if;
  if v_discount > v_subtotal then
    raise exception using errcode = '22023', message = 'DISCOUNT_EXCEEDS_SUBTOTAL';
  end if;
  v_total := v_subtotal - v_discount;
  if v_total <= 0 then
    raise exception using errcode = '22023', message = 'SALE_TOTAL_MUST_BE_POSITIVE';
  end if;

  update public.sales
  set subtotal_amount = v_subtotal,
      discount_amount = v_discount,
      total_amount = v_total,
      updated_at = now()
  where id = v_sale_id;

  insert into public.sale_payments (
    barberia_id, sale_id, payment_method_id, payment_method_name_snapshot,
    amount, reference, recorded_by
  ) values (
    p_barberia_id, v_sale_id, v_method.id, v_method.name, v_total,
    nullif(trim(p_reference), ''), auth.uid()
  );

  if p_customer_id is not null then
    update public.customers
    set total_spent = total_spent + v_total,
        updated_at = now()
    where barberia_id = p_barberia_id and id = p_customer_id;
  end if;

  v_result := public.sale_result_json(v_sale_id);
  return v_result || jsonb_build_object('idempotent_replay', false);
exception
  when unique_violation then
    select * into v_existing
    from public.sales
    where barberia_id = p_barberia_id and idempotency_key = p_idempotency_key;
    if found and v_existing.request_fingerprint = v_fingerprint then
      v_result := public.sale_result_json(v_existing.id);
      return v_result || jsonb_build_object('idempotent_replay', true);
    end if;
    raise;
end;
$$;

create trigger products_updated_at
before update on public.products
for each row execute function public.set_updated_at();
create trigger payment_methods_updated_at
before update on public.payment_methods
for each row execute function public.set_updated_at();

create trigger audit_products
after insert or update or delete on public.products
for each row execute function public.audit_row_change();
create trigger audit_payment_methods
after insert or update or delete on public.payment_methods
for each row execute function public.audit_row_change();
create trigger audit_sales
after insert or update on public.sales
for each row execute function public.audit_row_change();

alter table public.products enable row level security;
alter table public.payment_methods enable row level security;
alter table public.sales enable row level security;
alter table public.sale_items enable row level security;
alter table public.sale_payments enable row level security;

create policy products_admin_read
on public.products for select to authenticated
using (public.is_barberia_admin(barberia_id));
create policy products_admin_all
on public.products for all to authenticated
using (public.is_barberia_admin(barberia_id))
with check (public.is_barberia_admin(barberia_id));

create policy payment_methods_admin_read
on public.payment_methods for select to authenticated
using (public.is_barberia_admin(barberia_id));
create policy payment_methods_admin_all
on public.payment_methods for all to authenticated
using (public.is_barberia_admin(barberia_id))
with check (public.is_barberia_admin(barberia_id));

create policy sales_admin_read
on public.sales for select to authenticated
using (public.is_barberia_admin(barberia_id));
create policy sale_items_admin_read
on public.sale_items for select to authenticated
using (public.is_barberia_admin(barberia_id));
create policy sale_payments_admin_read
on public.sale_payments for select to authenticated
using (public.is_barberia_admin(barberia_id));

grant select, insert, update, delete on public.products, public.payment_methods to authenticated;
grant select on public.sales, public.sale_items, public.sale_payments to authenticated;
grant all privileges on public.products, public.payment_methods, public.sales,
  public.sale_items, public.sale_payments to service_role;

revoke all on function public.seed_default_payment_methods() from public;
revoke all on function public.sale_result_json(uuid) from public;
revoke all on function public.create_sale(uuid, uuid, uuid, jsonb, uuid, uuid, uuid, numeric, text, text) from public;

grant execute on function public.sale_result_json(uuid) to authenticated, service_role;
grant execute on function public.create_sale(uuid, uuid, uuid, jsonb, uuid, uuid, uuid, numeric, text, text)
  to authenticated, service_role;

commit;
