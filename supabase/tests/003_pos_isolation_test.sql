begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
) values
  ('00000000-0000-0000-0000-000000000000', '11000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'pos-admin-a@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"POS Admin A"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '11000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'pos-barber-a@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"POS Barbero A"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '11000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'pos-admin-b@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"POS Admin B"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '11000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'pos-outsider@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"POS Externo"}', now(), now(), '', '', '', '');

insert into public.barberias (id, slug, name, status, plan_id, created_by) values
  ('21000000-0000-4000-8000-000000000001', 'pos-a', 'POS A', 'active', (select id from public.plans where code = 'starter'), '11000000-0000-4000-8000-000000000001'),
  ('21000000-0000-4000-8000-000000000002', 'pos-b', 'POS B', 'active', (select id from public.plans where code = 'starter'), '11000000-0000-4000-8000-000000000003');

insert into public.barberia_memberships (barberia_id, profile_id, role, assigned_by) values
  ('21000000-0000-4000-8000-000000000001', '11000000-0000-4000-8000-000000000001', 'admin_barberia', '11000000-0000-4000-8000-000000000001'),
  ('21000000-0000-4000-8000-000000000001', '11000000-0000-4000-8000-000000000002', 'barber', '11000000-0000-4000-8000-000000000001'),
  ('21000000-0000-4000-8000-000000000002', '11000000-0000-4000-8000-000000000003', 'admin_barberia', '11000000-0000-4000-8000-000000000003');

insert into public.services (id, barberia_id, slug, name, price, duration_minutes) values
  ('31000000-0000-4000-8000-000000000001', '21000000-0000-4000-8000-000000000001', 'corte-pos-a', 'Corte POS A', 30000, 30),
  ('31000000-0000-4000-8000-000000000002', '21000000-0000-4000-8000-000000000002', 'corte-pos-b', 'Corte POS B', 35000, 30);

insert into public.barbers (id, barberia_id, profile_id, name) values
  ('41000000-0000-4000-8000-000000000001', '21000000-0000-4000-8000-000000000001', '11000000-0000-4000-8000-000000000002', 'Barbero POS A'),
  ('41000000-0000-4000-8000-000000000002', '21000000-0000-4000-8000-000000000002', null, 'Barbero POS B');

insert into public.barber_services (barberia_id, barber_id, service_id) values
  ('21000000-0000-4000-8000-000000000001', '41000000-0000-4000-8000-000000000001', '31000000-0000-4000-8000-000000000001'),
  ('21000000-0000-4000-8000-000000000002', '41000000-0000-4000-8000-000000000002', '31000000-0000-4000-8000-000000000002');

insert into public.customers (id, barberia_id, full_name, phone) values
  ('51000000-0000-4000-8000-000000000001', '21000000-0000-4000-8000-000000000001', 'Cliente POS A', '3001112200'),
  ('51000000-0000-4000-8000-000000000002', '21000000-0000-4000-8000-000000000002', 'Cliente POS B', '3001112200');

insert into public.appointments (
  id, barberia_id, appointment_number, idempotency_key, customer_id, service_id,
  barber_id, customer_name_snapshot, customer_phone_snapshot, service_name_snapshot,
  barber_name_snapshot, duration_minutes_snapshot, price_snapshot, starts_at, ends_at,
  status, public_token_hash
) values
  ('61000000-0000-4000-8000-000000000001', '21000000-0000-4000-8000-000000000001', 'CIT-POS-A-1', '71000000-0000-4000-8000-000000000001', '51000000-0000-4000-8000-000000000001', '31000000-0000-4000-8000-000000000001', '41000000-0000-4000-8000-000000000001', 'Cliente POS A', '3001112200', 'Corte POS A', 'Barbero POS A', 30, 30000, now() - interval '2 hours', now() - interval '90 minutes', 'attended', repeat('a', 64)),
  ('61000000-0000-4000-8000-000000000002', '21000000-0000-4000-8000-000000000001', 'CIT-POS-A-2', '71000000-0000-4000-8000-000000000002', '51000000-0000-4000-8000-000000000001', '31000000-0000-4000-8000-000000000001', '41000000-0000-4000-8000-000000000001', 'Cliente POS A', '3001112200', 'Corte POS A', 'Barbero POS A', 30, 30000, now() + interval '2 hours', now() + interval '150 minutes', 'confirmed', repeat('b', 64)),
  ('61000000-0000-4000-8000-000000000003', '21000000-0000-4000-8000-000000000002', 'CIT-POS-B-1', '71000000-0000-4000-8000-000000000003', '51000000-0000-4000-8000-000000000002', '31000000-0000-4000-8000-000000000002', '41000000-0000-4000-8000-000000000002', 'Cliente POS B', '3001112200', 'Corte POS B', 'Barbero POS B', 30, 35000, now() - interval '3 hours', now() - interval '150 minutes', 'attended', repeat('c', 64));

insert into public.products (id, barberia_id, sku, name, price) values
  ('81000000-0000-4000-8000-000000000001', '21000000-0000-4000-8000-000000000001', 'CERA-A', 'Cera A', 20000),
  ('81000000-0000-4000-8000-000000000002', '21000000-0000-4000-8000-000000000002', 'CERA-B', 'Cera B', 25000);

create temporary table pos_test_context as
select id as payment_method_b_id
from public.payment_methods
where barberia_id = '21000000-0000-4000-8000-000000000002' and code = 'efectivo';
grant select on pos_test_context to authenticated;

select ok(
  not exists (
    select 1
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and c.relname in ('products', 'payment_methods', 'sales', 'sale_items', 'sale_payments')
      and not c.relrowsecurity
  ),
  'todas las tablas POS tienen RLS'
);
select is((select count(*) from public.payment_methods where barberia_id = '21000000-0000-4000-8000-000000000001'), 6::bigint, 'A recibe seis métodos de pago predeterminados');
select is((select count(*) from public.payment_methods where barberia_id = '21000000-0000-4000-8000-000000000002'), 6::bigint, 'B recibe sus propios métodos de pago');

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"11000000-0000-4000-8000-000000000001"}', true);
select is((select count(*) from public.products), 1::bigint, 'admin A solo ve productos de A');
select is((select count(*) from public.payment_methods), 6::bigint, 'admin A solo ve métodos de A');
select throws_ok(
  $$insert into public.products (barberia_id, name, price) values ('21000000-0000-4000-8000-000000000002', 'Ataque B', 1)$$,
  '42501', null, 'RLS bloquea productos cruzados A hacia B'
);
select throws_ok(
  $$insert into public.sales (barberia_id, sale_number, idempotency_key, request_fingerprint, subtotal_amount, total_amount, created_by)
    values ('21000000-0000-4000-8000-000000000001', 'ATAQUE', gen_random_uuid(), 'x', 1, 1, '11000000-0000-4000-8000-000000000001')$$,
  '42501', null, 'las ventas no se insertan directamente desde el cliente'
);
select lives_ok(
  $$select public.create_sale(
    p_barberia_id => '21000000-0000-4000-8000-000000000001',
    p_idempotency_key => '91000000-0000-4000-8000-000000000001',
    p_payment_method_id => (select id from public.payment_methods where code = 'nequi'),
    p_items => '[{"kind":"product","id":"81000000-0000-4000-8000-000000000001","quantity":2}]',
    p_appointment_id => '61000000-0000-4000-8000-000000000001'
  )$$,
  'admin A cobra una cita atendida con un producto adicional'
);
select is(
  (public.create_sale(
    p_barberia_id => '21000000-0000-4000-8000-000000000001',
    p_idempotency_key => '91000000-0000-4000-8000-000000000001',
    p_payment_method_id => (select id from public.payment_methods where code = 'nequi'),
    p_items => '[{"kind":"product","id":"81000000-0000-4000-8000-000000000001","quantity":2}]',
    p_appointment_id => '61000000-0000-4000-8000-000000000001'
  ) ->> 'idempotent_replay')::boolean,
  true,
  'un reintento idéntico devuelve la venta sin duplicarla'
);
select throws_ok(
  $$select public.create_sale(
    p_barberia_id => '21000000-0000-4000-8000-000000000001',
    p_idempotency_key => '91000000-0000-4000-8000-000000000001',
    p_payment_method_id => (select id from public.payment_methods where code = 'nequi'),
    p_items => '[{"kind":"product","id":"81000000-0000-4000-8000-000000000001","quantity":3}]',
    p_appointment_id => '61000000-0000-4000-8000-000000000001'
  )$$,
  '22023', 'IDEMPOTENCY_KEY_REUSED', 'reutilizar la llave con otro contenido se rechaza'
);
select throws_ok(
  $$select public.create_sale(
    p_barberia_id => '21000000-0000-4000-8000-000000000001',
    p_idempotency_key => gen_random_uuid(),
    p_payment_method_id => (select id from public.payment_methods where code = 'efectivo'),
    p_items => '[]',
    p_appointment_id => '61000000-0000-4000-8000-000000000002'
  )$$,
  '22023', 'APPOINTMENT_NOT_ATTENDED', 'una cita no atendida no puede cobrarse'
);
select throws_ok(
  $$select public.create_sale(
    p_barberia_id => '21000000-0000-4000-8000-000000000001',
    p_idempotency_key => gen_random_uuid(),
    p_payment_method_id => (select id from public.payment_methods where code = 'efectivo'),
    p_items => '[]',
    p_appointment_id => '61000000-0000-4000-8000-000000000001'
  )$$,
  '22023', 'APPOINTMENT_ALREADY_SOLD', 'una cita no puede generar dos ventas'
);
select throws_ok(
  $$select public.create_sale(
    p_barberia_id => '21000000-0000-4000-8000-000000000001',
    p_idempotency_key => gen_random_uuid(),
    p_payment_method_id => (select id from public.payment_methods where code = 'efectivo'),
    p_items => '[{"kind":"product","id":"81000000-0000-4000-8000-000000000002","quantity":1}]'
  )$$,
  '22023', 'PRODUCT_NOT_AVAILABLE', 'A no vende un producto perteneciente a B'
);
select throws_ok(
  $$select public.create_sale(
    p_barberia_id => '21000000-0000-4000-8000-000000000001',
    p_idempotency_key => gen_random_uuid(),
    p_payment_method_id => (select payment_method_b_id from pos_test_context),
    p_items => '[{"kind":"product","id":"81000000-0000-4000-8000-000000000001","quantity":1}]'
  )$$,
  '22023', 'PAYMENT_METHOD_NOT_AVAILABLE', 'A no usa métodos de pago de B'
);
reset role;

select is((select count(*) from public.sales where barberia_id = '21000000-0000-4000-8000-000000000001'), 1::bigint, 'el reintento conserva una sola venta');
select is((select subtotal_amount from public.sales where barberia_id = '21000000-0000-4000-8000-000000000001'), 70000::numeric, 'el servidor calcula servicio más productos');
select is((select total_amount from public.sales where barberia_id = '21000000-0000-4000-8000-000000000001'), 70000::numeric, 'el total persiste como snapshot');
select is((select count(*) from public.sale_items where barberia_id = '21000000-0000-4000-8000-000000000001'), 2::bigint, 'la venta contiene servicio y producto');
select is((select amount from public.sale_payments where barberia_id = '21000000-0000-4000-8000-000000000001'), 70000::numeric, 'el pago coincide con el total autoritativo');
select is((select total_spent from public.customers where id = '51000000-0000-4000-8000-000000000001'), 70000::numeric, 'el gasto acumulado del cliente se actualiza');
select is((select appointment_id from public.sales where barberia_id = '21000000-0000-4000-8000-000000000001'), '61000000-0000-4000-8000-000000000001'::uuid, 'la venta queda relacionada con la cita');
select is((select customer_name_snapshot from public.sales where barberia_id = '21000000-0000-4000-8000-000000000001'), 'Cliente POS A', 'la venta congela el nombre del cliente');
select is((select name_snapshot from public.sale_items where product_id = '81000000-0000-4000-8000-000000000001'), 'Cera A', 'el item congela el nombre del producto');
update public.products set name = 'Cera A Renombrada', price = 99000 where id = '81000000-0000-4000-8000-000000000001';
select is((select unit_price from public.sale_items where product_id = '81000000-0000-4000-8000-000000000001'), 20000::numeric, 'cambiar el catálogo no reescribe el precio histórico');
select throws_ok(
  $$insert into public.sale_items (barberia_id, sale_id, line_number, kind, product_id, name_snapshot, quantity, unit_price)
    select '21000000-0000-4000-8000-000000000001', id, 99, 'product', '81000000-0000-4000-8000-000000000002', 'Ataque', 1, 1
    from public.sales where barberia_id = '21000000-0000-4000-8000-000000000001'$$,
  '23503', null, 'FK compuesta bloquea un item de B dentro de una venta de A'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"11000000-0000-4000-8000-000000000003"}', true);
select is((select count(*) from public.sales), 0::bigint, 'admin B no ve ventas de A');
select is((select count(*) from public.sale_items), 0::bigint, 'admin B no ve items de A');
select is((select count(*) from public.sale_payments), 0::bigint, 'admin B no ve pagos de A');
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"11000000-0000-4000-8000-000000000002"}', true);
select is((select count(*) from public.products), 0::bigint, 'el barbero no accede al catálogo administrativo del POS');
select throws_ok(
  $$select public.create_sale(
    p_barberia_id => '21000000-0000-4000-8000-000000000001',
    p_idempotency_key => gen_random_uuid(),
    p_payment_method_id => '00000000-0000-4000-8000-000000000001',
    p_items => '[]'
  )$$,
  '42501', 'SALE_ACCESS_DENIED', 'un barbero no puede registrar ventas'
);
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"11000000-0000-4000-8000-000000000004"}', true);
select is((select count(*) from public.sales), 0::bigint, 'un usuario sin membresía no ve ventas');
reset role;

select * from finish();
rollback;
