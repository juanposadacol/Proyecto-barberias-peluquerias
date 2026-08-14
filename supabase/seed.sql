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
