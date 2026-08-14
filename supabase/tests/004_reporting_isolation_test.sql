begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
) values
  ('00000000-0000-0000-0000-000000000000', '12000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'report-admin-a@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Report Admin A"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '12000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'report-admin-b@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Report Admin B"}', now(), now(), '', '', '', '');

insert into public.barberias (id, slug, name, timezone, status, plan_id, created_by) values
  ('22000000-0000-4000-8000-000000000001', 'report-a', 'Reportes A', 'America/Bogota', 'active', (select id from public.plans where code = 'starter'), '12000000-0000-4000-8000-000000000001'),
  ('22000000-0000-4000-8000-000000000002', 'report-b', 'Reportes B', 'Europe/Madrid', 'active', (select id from public.plans where code = 'starter'), '12000000-0000-4000-8000-000000000002');

insert into public.barberia_memberships (barberia_id, profile_id, role, assigned_by) values
  ('22000000-0000-4000-8000-000000000001', '12000000-0000-4000-8000-000000000001', 'admin_barberia', '12000000-0000-4000-8000-000000000001'),
  ('22000000-0000-4000-8000-000000000002', '12000000-0000-4000-8000-000000000002', 'admin_barberia', '12000000-0000-4000-8000-000000000002');

insert into public.services (id, barberia_id, slug, name, price, duration_minutes) values
  ('32000000-0000-4000-8000-000000000001', '22000000-0000-4000-8000-000000000001', 'reporte-corte-a', 'Corte A', 99000, 30),
  ('32000000-0000-4000-8000-000000000002', '22000000-0000-4000-8000-000000000002', 'reporte-corte-b', 'Corte B', 35000, 30);

insert into public.barbers (id, barberia_id, name) values
  ('42000000-0000-4000-8000-000000000001', '22000000-0000-4000-8000-000000000001', 'Barbero A'),
  ('42000000-0000-4000-8000-000000000002', '22000000-0000-4000-8000-000000000002', 'Barbero B');

insert into public.customers (id, barberia_id, full_name, phone) values
  ('52000000-0000-4000-8000-000000000001', '22000000-0000-4000-8000-000000000001', 'Cliente Recurrente A', '3001234500'),
  ('52000000-0000-4000-8000-000000000002', '22000000-0000-4000-8000-000000000001', 'Cliente Nuevo A', '3001234501'),
  ('52000000-0000-4000-8000-000000000003', '22000000-0000-4000-8000-000000000002', 'Cliente B', '3001234500');

insert into public.products (id, barberia_id, name, price) values
  ('82000000-0000-4000-8000-000000000001', '22000000-0000-4000-8000-000000000001', 'Cera A', 88000),
  ('82000000-0000-4000-8000-000000000002', '22000000-0000-4000-8000-000000000002', 'Cera B', 25000);

insert into public.appointments (
  id, barberia_id, appointment_number, idempotency_key, customer_id, service_id,
  barber_id, customer_name_snapshot, customer_phone_snapshot, service_name_snapshot,
  barber_name_snapshot, duration_minutes_snapshot, price_snapshot, starts_at, ends_at,
  status, public_token_hash
) values
  ('62000000-0000-4000-8000-000000000001', '22000000-0000-4000-8000-000000000001', 'CIT-REPORT-A-1', '72000000-0000-4000-8000-000000000001', '52000000-0000-4000-8000-000000000001', '32000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'Cliente Recurrente A', '3001234500', 'Corte A', 'Barbero A', 30, 30000, '2026-08-14 09:00-05', '2026-08-14 09:30-05', 'attended', repeat('a', 64)),
  ('62000000-0000-4000-8000-000000000002', '22000000-0000-4000-8000-000000000001', 'CIT-REPORT-A-2', '72000000-0000-4000-8000-000000000002', '52000000-0000-4000-8000-000000000001', '32000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'Cliente Recurrente A', '3001234500', 'Corte A', 'Barbero A', 30, 30000, '2026-07-10 09:00-05', '2026-07-10 09:30-05', 'attended', repeat('b', 64)),
  ('62000000-0000-4000-8000-000000000003', '22000000-0000-4000-8000-000000000001', 'CIT-REPORT-A-3', '72000000-0000-4000-8000-000000000003', '52000000-0000-4000-8000-000000000002', '32000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'Cliente Nuevo A', '3001234501', 'Corte A', 'Barbero A', 30, 30000, '2026-08-14 10:00-05', '2026-08-14 10:30-05', 'cancelled', repeat('c', 64)),
  ('62000000-0000-4000-8000-000000000004', '22000000-0000-4000-8000-000000000001', 'CIT-REPORT-A-4', '72000000-0000-4000-8000-000000000004', '52000000-0000-4000-8000-000000000002', '32000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'Cliente Nuevo A', '3001234501', 'Corte A', 'Barbero A', 30, 30000, '2026-08-14 11:00-05', '2026-08-14 11:30-05', 'no_show', repeat('d', 64)),
  ('62000000-0000-4000-8000-000000000005', '22000000-0000-4000-8000-000000000001', 'CIT-REPORT-A-5', '72000000-0000-4000-8000-000000000005', '52000000-0000-4000-8000-000000000002', '32000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'Cliente Nuevo A', '3001234501', 'Corte A', 'Barbero A', 30, 30000, '2026-08-14 23:30-05', '2026-08-15 00:00-05', 'confirmed', repeat('e', 64)),
  ('62000000-0000-4000-8000-000000000006', '22000000-0000-4000-8000-000000000002', 'CIT-REPORT-B-1', '72000000-0000-4000-8000-000000000006', '52000000-0000-4000-8000-000000000003', '32000000-0000-4000-8000-000000000002', '42000000-0000-4000-8000-000000000002', 'Cliente B', '3001234500', 'Corte B', 'Barbero B', 30, 35000, '2026-08-14 09:00+02', '2026-08-14 09:30+02', 'attended', repeat('f', 64));

insert into public.sales (
  id, barberia_id, sale_number, idempotency_key, request_fingerprint, appointment_id,
  customer_id, barber_id, customer_name_snapshot, customer_phone_snapshot,
  barber_name_snapshot, subtotal_amount, total_amount, status, sold_at, created_by
) values
  ('92000000-0000-4000-8000-000000000001', '22000000-0000-4000-8000-000000000001', 'VTA-REPORT-A-1', '93000000-0000-4000-8000-000000000001', repeat('1', 64), '62000000-0000-4000-8000-000000000001', '52000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'Cliente Recurrente A', '3001234500', 'Barbero A', 50000, 50000, 'completed', '2026-08-14 09:35-05', '12000000-0000-4000-8000-000000000001'),
  ('92000000-0000-4000-8000-000000000002', '22000000-0000-4000-8000-000000000001', 'VTA-REPORT-A-2', '93000000-0000-4000-8000-000000000002', repeat('2', 64), null, '52000000-0000-4000-8000-000000000002', '42000000-0000-4000-8000-000000000001', 'Cliente Nuevo A', '3001234501', 'Barbero A', 40000, 40000, 'completed', '2026-08-14 23:45-05', '12000000-0000-4000-8000-000000000001'),
  ('92000000-0000-4000-8000-000000000003', '22000000-0000-4000-8000-000000000001', 'VTA-REPORT-A-OLD', '93000000-0000-4000-8000-000000000003', repeat('3', 64), '62000000-0000-4000-8000-000000000002', '52000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'Cliente Recurrente A', '3001234500', 'Barbero A', 30000, 30000, 'completed', '2026-07-10 09:35-05', '12000000-0000-4000-8000-000000000001'),
  ('92000000-0000-4000-8000-000000000004', '22000000-0000-4000-8000-000000000001', 'VTA-REPORT-A-VOID', '93000000-0000-4000-8000-000000000004', repeat('4', 64), null, '52000000-0000-4000-8000-000000000002', '42000000-0000-4000-8000-000000000001', 'Cliente Nuevo A', '3001234501', 'Barbero A', 99000, 99000, 'voided', '2026-08-14 12:00-05', '12000000-0000-4000-8000-000000000001'),
  ('92000000-0000-4000-8000-000000000005', '22000000-0000-4000-8000-000000000002', 'VTA-REPORT-B-1', '93000000-0000-4000-8000-000000000005', repeat('5', 64), '62000000-0000-4000-8000-000000000006', '52000000-0000-4000-8000-000000000003', '42000000-0000-4000-8000-000000000002', 'Cliente B', '3001234500', 'Barbero B', 35000, 35000, 'completed', '2026-08-14 09:35+02', '12000000-0000-4000-8000-000000000002');

insert into public.sale_items (barberia_id, sale_id, line_number, kind, service_id, product_id, barber_id, name_snapshot, quantity, unit_price) values
  ('22000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000001', 1, 'service', '32000000-0000-4000-8000-000000000001', null, '42000000-0000-4000-8000-000000000001', 'Corte A', 1, 30000),
  ('22000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000001', 2, 'product', null, '82000000-0000-4000-8000-000000000001', '42000000-0000-4000-8000-000000000001', 'Cera A', 1, 20000),
  ('22000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000002', 1, 'service', '32000000-0000-4000-8000-000000000001', null, '42000000-0000-4000-8000-000000000001', 'Corte A', 1, 40000),
  ('22000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000003', 1, 'service', '32000000-0000-4000-8000-000000000001', null, '42000000-0000-4000-8000-000000000001', 'Corte A', 1, 30000),
  ('22000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000004', 1, 'service', '32000000-0000-4000-8000-000000000001', null, '42000000-0000-4000-8000-000000000001', 'Corte A', 1, 99000),
  ('22000000-0000-4000-8000-000000000002', '92000000-0000-4000-8000-000000000005', 1, 'service', '32000000-0000-4000-8000-000000000002', null, '42000000-0000-4000-8000-000000000002', 'Corte B', 1, 35000);

insert into public.sale_payments (barberia_id, sale_id, payment_method_id, payment_method_name_snapshot, amount, recorded_by, paid_at) values
  ('22000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000001', (select id from public.payment_methods where barberia_id = '22000000-0000-4000-8000-000000000001' and code = 'efectivo'), 'Efectivo', 50000, '12000000-0000-4000-8000-000000000001', '2026-08-14 09:35-05'),
  ('22000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000002', (select id from public.payment_methods where barberia_id = '22000000-0000-4000-8000-000000000001' and code = 'nequi'), 'Nequi', 40000, '12000000-0000-4000-8000-000000000001', '2026-08-14 23:45-05'),
  ('22000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000003', (select id from public.payment_methods where barberia_id = '22000000-0000-4000-8000-000000000001' and code = 'tarjeta'), 'Tarjeta', 30000, '12000000-0000-4000-8000-000000000001', '2026-07-10 09:35-05'),
  ('22000000-0000-4000-8000-000000000002', '92000000-0000-4000-8000-000000000005', (select id from public.payment_methods where barberia_id = '22000000-0000-4000-8000-000000000002' and code = 'efectivo'), 'Efectivo', 35000, '12000000-0000-4000-8000-000000000002', '2026-08-14 09:35+02');

select has_column('public', 'customers', 'is_active', 'clientes tienen estado activo');
select ok((select relrowsecurity from pg_class where oid = 'public.customers'::regclass), 'clientes conserva RLS activo');
select ok(not has_function_privilege('anon', 'public.get_business_report(uuid,date,date)', 'execute'), 'anon no puede ejecutar reportes administrativos');
select ok(not has_function_privilege('anon', 'public.get_sale_detail(uuid,uuid)', 'execute'), 'anon no puede consultar detalles financieros');

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"12000000-0000-4000-8000-000000000001"}', true);

select is((select count(*) from public.customers), 2::bigint, 'admin A no consulta clientes de B');
select is((select count(*) from public.sales), 4::bigint, 'admin A no consulta ventas de B');
select is((select count(*) from public.barbers), 1::bigint, 'admin A no consulta desempeño potencial de barberos de B');
select is((public.get_customer_directory('22000000-0000-4000-8000-000000000001', null, 'last_visit', 1, 20) ->> 'total')::integer, 2, 'directorio devuelve solo clientes de A');
select is((public.get_customer_directory('22000000-0000-4000-8000-000000000001', '3001234501', 'visits', 1, 20) ->> 'total')::integer, 1, 'directorio busca por celular');
select is(public.get_customer_directory('22000000-0000-4000-8000-000000000001', 'Cliente Recurrente', 'total_spent', 1, 20) #>> '{customers,0,full_name}', 'Cliente Recurrente A', 'directorio busca por nombre');
select is((public.get_customer_directory('22000000-0000-4000-8000-000000000001', null, 'total_spent', 1, 20) #>> '{customers,0,total_spent}')::numeric, 80000::numeric, 'directorio suma solo ventas completadas del cliente');
select is((public.get_customer_directory('22000000-0000-4000-8000-000000000001', null, 'visits', 1, 20) #>> '{customers,0,visits}')::integer, 2, 'directorio ordena por visitas atendidas');
select is((public.get_customer_detail('22000000-0000-4000-8000-000000000001', '52000000-0000-4000-8000-000000000001', 1, 20) #>> '{metrics,average_ticket}')::numeric, 40000::numeric, 'ticket promedio del cliente usa ventas completadas');
select is((public.get_customer_detail('22000000-0000-4000-8000-000000000001', '52000000-0000-4000-8000-000000000001', 1, 20) ->> 'total_events')::integer, 2, 'ficha pagina el historial sin duplicar venta vinculada');
select throws_ok($$select public.get_customer_detail('22000000-0000-4000-8000-000000000001', '52000000-0000-4000-8000-000000000003', 1, 20)$$, 'P0002', 'CUSTOMER_NOT_FOUND', 'identificador de cliente B manipulado no filtra datos');
select throws_ok($$select public.get_customer_directory('22000000-0000-4000-8000-000000000002', null, 'last_visit', 1, 20)$$, '42501', 'REPORT_ACCESS_DENIED', 'RPC de clientes rechaza tenant B');
select throws_ok($$select public.get_business_report('22000000-0000-4000-8000-000000000002', '2026-08-14', '2026-08-14')$$, '42501', 'REPORT_ACCESS_DENIED', 'RPC de estadísticas rechaza tenant B');

select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{sales,total}')::numeric, 90000::numeric, 'ventas del período excluyen anuladas');
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{sales,count}')::integer, 2, 'cantidad de ventas completadas correcta');
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{sales,average_ticket}')::numeric, 45000::numeric, 'ticket promedio del período correcto');
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{sales,services_sold}')::integer, 2, 'servicios vendidos usan sale_items');
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{sales,products_sold}')::integer, 1, 'productos vendidos se mantienen separados');
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{top_services,0,revenue}')::numeric, 70000::numeric, 'ingreso de servicios usa snapshots vendidos');
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{top_products,0,revenue}')::numeric, 20000::numeric, 'ingreso de productos usa snapshots vendidos');
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{barbers,0,service_revenue}')::numeric, 70000::numeric, 'barbero recibe solo ingresos de items de servicio');
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{barbers,0,services}')::integer, 2, 'servicios realizados por barbero correctos');
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{appointments,cancelled}')::integer, 1, 'cancelaciones provienen de citas');
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{appointments,cancellation_percentage}')::numeric, 25.0::numeric, 'porcentaje de cancelación correcto');
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{appointments,no_shows}')::integer, 1, 'no asistencias provienen de citas');
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{appointments,no_show_percentage}')::numeric, 25.0::numeric, 'porcentaje de no asistencia correcto');
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{customers,new}')::integer, 1, 'cliente nuevo usa primera actividad válida');
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{customers,recurring}')::integer, 1, 'cliente recurrente tenía actividad previa');
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{customers,retention_returned}')::integer, 1, 'retención cuenta quien regresó');
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{customers,retention_eligible}')::integer, 1, 'retención define población elegible previa');
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{payments,0,total}')::numeric + (public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{payments,1,total}')::numeric, 90000::numeric, 'formas de pago suman operaciones reales');
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2025-01-01', '2025-01-01') #>> '{sales,total}')::numeric, 0::numeric, 'período sin datos devuelve ventas cero');
select is(jsonb_array_length(public.get_business_report('22000000-0000-4000-8000-000000000001', '2025-01-01', '2025-01-01') -> 'trend'), 0, 'período sin datos devuelve serie vacía');
select is(public.get_dashboard_metrics('22000000-0000-4000-8000-000000000001', '2026-08-15 03:00+00') ->> 'local_date', '2026-08-14', 'dashboard respeta timezone America/Bogota cerca de medianoche UTC');
select is((public.get_dashboard_metrics('22000000-0000-4000-8000-000000000001', '2026-08-15 03:00+00') ->> 'appointments_total')::integer, 4, 'dashboard incluye todo el día civil de la barbería');
select is((public.get_dashboard_metrics('22000000-0000-4000-8000-000000000001', '2026-08-15 03:00+00') ->> 'sales_total')::numeric, 90000::numeric, 'dashboard usa ventas completadas del día local');
select is((public.get_sales_history('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14', null, null, null, null, 1, 20) ->> 'total')::integer, 3, 'historial incluye completadas y anuladas sin mezclar B');
select is(public.get_sales_history('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14', 'VTA-REPORT-A-2', null, null, null, 1, 20) #>> '{sales,0,origin}', 'manual', 'historial identifica venta manual');
select is(public.get_sale_detail('22000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000001') #>> '{items,0,name}', 'Corte A', 'detalle de venta conserva snapshot de item');
select throws_ok($$select public.get_sale_detail('22000000-0000-4000-8000-000000000001', '92000000-0000-4000-8000-000000000005')$$, 'P0002', 'SALE_NOT_FOUND', 'identificador de venta B manipulado no filtra datos');
select throws_ok($$select public.get_sales_history('22000000-0000-4000-8000-000000000002', '2026-08-14', '2026-08-14', null, null, null, null, 1, 20)$$, '42501', 'REPORT_ACCESS_DENIED', 'historial rechaza tenant B');

reset role;
update public.services set price = 150000 where id = '32000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"12000000-0000-4000-8000-000000000001"}', true);
select is((public.get_business_report('22000000-0000-4000-8000-000000000001', '2026-08-14', '2026-08-14') #>> '{top_services,0,revenue}')::numeric, 70000::numeric, 'cambiar precio vivo no altera ingresos históricos');
reset role;

select * from finish();
rollback;
