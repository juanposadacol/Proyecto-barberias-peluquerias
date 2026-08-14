-- Datos demostrativos exclusivos del entorno local. No se aplican con `supabase db push`.
insert into auth.users (
  instance_id,
  id,
  aud,
  role,
  email,
  encrypted_password,
  email_confirmed_at,
  raw_app_meta_data,
  raw_user_meta_data,
  created_at,
  updated_at,
  confirmation_token,
  email_change,
  email_change_token_new,
  recovery_token
) values
  (
    '00000000-0000-0000-0000-000000000000',
    'a0000000-0000-4000-8000-000000000001',
    'authenticated',
    'authenticated',
    'admin@demo.localhost',
    extensions.crypt('LocalDemo!2026', extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Administrador Demo"}',
    now(),
    now(),
    '',
    '',
    '',
    ''
  ),
  (
    '00000000-0000-0000-0000-000000000000',
    'a0000000-0000-4000-8000-000000000002',
    'authenticated',
    'authenticated',
    'barbero@demo.localhost',
    extensions.crypt('LocalDemo!2026', extensions.gen_salt('bf')),
    now(),
    '{"provider":"email","providers":["email"]}',
    '{"full_name":"Mateo Ríos"}',
    now(),
    now(),
    '',
    '',
    '',
    ''
  );

insert into public.barberias (
  id, slug, name, timezone, currency, status, plan_id, created_by
) values (
  'b0000000-0000-4000-8000-000000000001',
  'el-patron-demo',
  'El Patrón Barber Club',
  'America/Bogota',
  'COP',
  'active',
  (select id from public.plans where code = 'starter'),
  'a0000000-0000-4000-8000-000000000001'
);

insert into public.barberia_memberships (
  barberia_id, profile_id, role, assigned_by
) values
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'admin_barberia', 'a0000000-0000-4000-8000-000000000001'),
  ('b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', 'barber', 'a0000000-0000-4000-8000-000000000001');

insert into public.barberia_settings (
  barberia_id,
  template_id,
  tagline,
  description,
  primary_color,
  accent_color,
  contact_phone,
  whatsapp_phone,
  email,
  address,
  city,
  department,
  instagram_url,
  is_published,
  slot_interval_minutes,
  booking_horizon_days,
  minimum_notice_minutes
) values (
  'b0000000-0000-4000-8000-000000000001',
  (select id from public.templates where code = 'urban'),
  'Cortes con carácter, servicio con clase.',
  'Una barbería de demostración para validar el sitio público y la operación diaria.',
  '#111827',
  '#f59e0b',
  '+57 300 555 0101',
  '+57 300 555 0101',
  'hola@demo.localhost',
  'Carrera 7 # 72-41',
  'Bogotá',
  'Cundinamarca',
  'https://instagram.com/',
  true,
  30,
  60,
  0
);

insert into public.barberia_domains (
  barberia_id, hostname, kind, status, is_primary, verified_at
) values (
  'b0000000-0000-4000-8000-000000000001',
  'demo.localhost',
  'subdomain',
  'active',
  true,
  now()
);

insert into public.services (
  id, barberia_id, slug, name, description, price, duration_minutes, sort_order, created_by
) values
  ('c0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'corte-clasico', 'Corte clásico', 'Asesoría, corte y acabado.', 30000, 30, 1, 'a0000000-0000-4000-8000-000000000001'),
  ('c0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'barba-premium', 'Barba premium', 'Perfilado, toalla caliente y bálsamo.', 25000, 30, 2, 'a0000000-0000-4000-8000-000000000001'),
  ('c0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', 'combo-patron', 'Combo Patrón', 'Corte y ritual completo de barba.', 50000, 60, 3, 'a0000000-0000-4000-8000-000000000001');

insert into public.barbers (
  id, barberia_id, profile_id, name, specialty, bio, sort_order, created_by
) values
  ('d0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000002', 'Mateo Ríos', 'Degradados y textura', 'Barbero principal con ocho años de experiencia.', 1, 'a0000000-0000-4000-8000-000000000001'),
  ('d0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', null, 'Samuel León', 'Barba y corte clásico', 'Especialista en rituales de afeitado tradicional.', 2, 'a0000000-0000-4000-8000-000000000001');

insert into public.barber_services (barberia_id, barber_id, service_id)
select
  'b0000000-0000-4000-8000-000000000001'::uuid,
  barber_id,
  service_id
from unnest(array[
  'd0000000-0000-4000-8000-000000000001'::uuid,
  'd0000000-0000-4000-8000-000000000002'::uuid
]) as barber(barber_id)
cross join unnest(array[
  'c0000000-0000-4000-8000-000000000001'::uuid,
  'c0000000-0000-4000-8000-000000000002'::uuid,
  'c0000000-0000-4000-8000-000000000003'::uuid
]) as service(service_id);

insert into public.business_hours (barberia_id, weekday, opens_at, closes_at)
select
  'b0000000-0000-4000-8000-000000000001',
  weekday,
  case when weekday = 0 then time '10:00' else time '09:00' end,
  case when weekday = 0 then time '16:00' else time '19:00' end
from generate_series(0, 6) as weekday;

insert into public.barber_hours (barberia_id, barber_id, weekday, starts_at, ends_at)
select
  'b0000000-0000-4000-8000-000000000001',
  barber_id,
  weekday,
  case when weekday = 0 then time '10:00' else time '09:00' end,
  case when weekday = 0 then time '16:00' else time '19:00' end
from unnest(array[
  'd0000000-0000-4000-8000-000000000001'::uuid,
  'd0000000-0000-4000-8000-000000000002'::uuid
]) as barber(barber_id)
cross join generate_series(0, 6) as weekday;

insert into public.products (
  id, barberia_id, sku, name, description, price, sort_order, created_by
) values
  ('e0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'CERA-MATE', 'Cera efecto mate', 'Fijación media y acabado natural.', 22000, 1, 'a0000000-0000-4000-8000-000000000001'),
  ('e0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'ACEITE-BARBA', 'Aceite para barba', 'Hidratación y aroma amaderado.', 28000, 2, 'a0000000-0000-4000-8000-000000000001'),
  ('e0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', 'SHAMPOO', 'Shampoo profesional', 'Limpieza suave para uso diario.', 32000, 3, 'a0000000-0000-4000-8000-000000000001');

insert into public.customers (
  id, barberia_id, full_name, phone, first_visit_at, last_visit_at,
  total_visits, total_spent, notes
) values
  ('f1000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'Carlos Gómez', '3005550101', ((current_date - 35) + time '09:00') at time zone 'America/Bogota', (current_date + time '09:00') at time zone 'America/Bogota', 2, 102000, 'Prefiere laterales bajos y acabado mate.'),
  ('f1000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'Andrés Ruiz', '3015550102', ((current_date - 1) + time '11:00') at time zone 'America/Bogota', ((current_date - 1) + time '11:00') at time zone 'America/Bogota', 1, 50000, null),
  ('f1000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', 'Sebastián Torres', '3025550103', null, null, 0, 0, 'Primera reserva pendiente.');

insert into public.appointments (
  id, barberia_id, appointment_number, idempotency_key, customer_id, service_id,
  barber_id, customer_name_snapshot, customer_phone_snapshot, service_name_snapshot,
  barber_name_snapshot, duration_minutes_snapshot, price_snapshot, starts_at, ends_at,
  status, channel, public_token_hash, attended_at, cancelled_at, no_show_at
) values
  ('f2000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'CIT-DEMO-0001', 'f3000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'Carlos Gómez', '3005550101', 'Corte clásico', 'Mateo Ríos', 30, 30000, (current_date + time '09:00') at time zone 'America/Bogota', (current_date + time '09:30') at time zone 'America/Bogota', 'attended', 'admin', repeat('1', 64), (current_date + time '09:30') at time zone 'America/Bogota', null, null),
  ('f2000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'CIT-DEMO-0002', 'f3000000-0000-4000-8000-000000000002', 'f1000000-0000-4000-8000-000000000001', 'c0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000001', 'Carlos Gómez', '3005550101', 'Combo Patrón', 'Mateo Ríos', 60, 50000, ((current_date - 35) + time '09:00') at time zone 'America/Bogota', ((current_date - 35) + time '10:00') at time zone 'America/Bogota', 'attended', 'web', repeat('2', 64), ((current_date - 35) + time '10:00') at time zone 'America/Bogota', null, null),
  ('f2000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', 'CIT-DEMO-0003', 'f3000000-0000-4000-8000-000000000003', 'f1000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000003', 'd0000000-0000-4000-8000-000000000002', 'Andrés Ruiz', '3015550102', 'Combo Patrón', 'Samuel León', 60, 50000, ((current_date - 1) + time '11:00') at time zone 'America/Bogota', ((current_date - 1) + time '12:00') at time zone 'America/Bogota', 'attended', 'web', repeat('3', 64), ((current_date - 1) + time '12:00') at time zone 'America/Bogota', null, null),
  ('f2000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000001', 'CIT-DEMO-0004', 'f3000000-0000-4000-8000-000000000004', 'f1000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'Sebastián Torres', '3025550103', 'Corte clásico', 'Mateo Ríos', 30, 30000, (current_date + time '16:00') at time zone 'America/Bogota', (current_date + time '16:30') at time zone 'America/Bogota', 'confirmed', 'web', repeat('4', 64), null, null, null),
  ('f2000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000001', 'CIT-DEMO-0005', 'f3000000-0000-4000-8000-000000000005', 'f1000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000002', 'Andrés Ruiz', '3015550102', 'Barba premium', 'Samuel León', 30, 25000, (current_date + time '17:00') at time zone 'America/Bogota', (current_date + time '17:30') at time zone 'America/Bogota', 'pending', 'phone', repeat('5', 64), null, null, null),
  ('f2000000-0000-4000-8000-000000000006', 'b0000000-0000-4000-8000-000000000001', 'CIT-DEMO-0006', 'f3000000-0000-4000-8000-000000000006', 'f1000000-0000-4000-8000-000000000003', 'c0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000002', 'Sebastián Torres', '3025550103', 'Barba premium', 'Samuel León', 30, 25000, ((current_date - 2) + time '15:00') at time zone 'America/Bogota', ((current_date - 2) + time '15:30') at time zone 'America/Bogota', 'cancelled', 'web', repeat('6', 64), null, ((current_date - 3) + time '10:00') at time zone 'America/Bogota', null),
  ('f2000000-0000-4000-8000-000000000007', 'b0000000-0000-4000-8000-000000000001', 'CIT-DEMO-0007', 'f3000000-0000-4000-8000-000000000007', 'f1000000-0000-4000-8000-000000000002', 'c0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'Andrés Ruiz', '3015550102', 'Corte clásico', 'Mateo Ríos', 30, 30000, ((current_date - 3) + time '14:00') at time zone 'America/Bogota', ((current_date - 3) + time '14:30') at time zone 'America/Bogota', 'no_show', 'web', repeat('7', 64), null, null, ((current_date - 3) + time '14:30') at time zone 'America/Bogota');

insert into public.sales (
  id, barberia_id, sale_number, idempotency_key, request_fingerprint, appointment_id,
  customer_id, barber_id, customer_name_snapshot, customer_phone_snapshot,
  barber_name_snapshot, subtotal_amount, discount_amount, total_amount, sold_at, created_by
) values
  ('f4000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'VTA-DEMO-0001', 'f5000000-0000-4000-8000-000000000001', repeat('a', 64), 'f2000000-0000-4000-8000-000000000001', 'f1000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'Carlos Gómez', '3005550101', 'Mateo Ríos', 52000, 0, 52000, (current_date + time '09:35') at time zone 'America/Bogota', 'a0000000-0000-4000-8000-000000000001'),
  ('f4000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000001', 'VTA-DEMO-0002', 'f5000000-0000-4000-8000-000000000002', repeat('b', 64), 'f2000000-0000-4000-8000-000000000003', 'f1000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000002', 'Andrés Ruiz', '3015550102', 'Samuel León', 50000, 0, 50000, ((current_date - 1) + time '12:05') at time zone 'America/Bogota', 'a0000000-0000-4000-8000-000000000001'),
  ('f4000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000001', 'VTA-DEMO-0003', 'f5000000-0000-4000-8000-000000000003', repeat('c', 64), 'f2000000-0000-4000-8000-000000000002', 'f1000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'Carlos Gómez', '3005550101', 'Mateo Ríos', 50000, 0, 50000, ((current_date - 35) + time '10:05') at time zone 'America/Bogota', 'a0000000-0000-4000-8000-000000000001');

insert into public.sale_items (
  barberia_id, sale_id, line_number, kind, service_id, product_id, barber_id,
  name_snapshot, quantity, unit_price
) values
  ('b0000000-0000-4000-8000-000000000001', 'f4000000-0000-4000-8000-000000000001', 1, 'service', 'c0000000-0000-4000-8000-000000000001', null, 'd0000000-0000-4000-8000-000000000001', 'Corte clásico', 1, 30000),
  ('b0000000-0000-4000-8000-000000000001', 'f4000000-0000-4000-8000-000000000001', 2, 'product', null, 'e0000000-0000-4000-8000-000000000001', 'd0000000-0000-4000-8000-000000000001', 'Cera efecto mate', 1, 22000),
  ('b0000000-0000-4000-8000-000000000001', 'f4000000-0000-4000-8000-000000000002', 1, 'service', 'c0000000-0000-4000-8000-000000000003', null, 'd0000000-0000-4000-8000-000000000002', 'Combo Patrón', 1, 50000),
  ('b0000000-0000-4000-8000-000000000001', 'f4000000-0000-4000-8000-000000000003', 1, 'service', 'c0000000-0000-4000-8000-000000000003', null, 'd0000000-0000-4000-8000-000000000001', 'Combo Patrón', 1, 50000);

insert into public.sale_payments (
  barberia_id, sale_id, payment_method_id, payment_method_name_snapshot,
  amount, recorded_by, paid_at
) values
  ('b0000000-0000-4000-8000-000000000001', 'f4000000-0000-4000-8000-000000000001', (select id from public.payment_methods where barberia_id = 'b0000000-0000-4000-8000-000000000001' and code = 'nequi'), 'Nequi', 52000, 'a0000000-0000-4000-8000-000000000001', (current_date + time '09:35') at time zone 'America/Bogota'),
  ('b0000000-0000-4000-8000-000000000001', 'f4000000-0000-4000-8000-000000000002', (select id from public.payment_methods where barberia_id = 'b0000000-0000-4000-8000-000000000001' and code = 'efectivo'), 'Efectivo', 50000, 'a0000000-0000-4000-8000-000000000001', ((current_date - 1) + time '12:05') at time zone 'America/Bogota'),
  ('b0000000-0000-4000-8000-000000000001', 'f4000000-0000-4000-8000-000000000003', (select id from public.payment_methods where barberia_id = 'b0000000-0000-4000-8000-000000000001' and code = 'tarjeta'), 'Tarjeta', 50000, 'a0000000-0000-4000-8000-000000000001', ((current_date - 35) + time '10:05') at time zone 'America/Bogota');
