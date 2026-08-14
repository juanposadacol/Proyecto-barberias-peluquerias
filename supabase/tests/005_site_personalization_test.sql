begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

-- Escenario: Barbería A completa y publicada, Barbería B incompleta.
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
  ('00000000-0000-0000-0000-000000000000', '50000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'super-p7@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Super Admin"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '50000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'admin-a-p7@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Admin A"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '50000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'barber-a-p7@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Barbero A"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '50000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'admin-b-p7@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Admin B"}', now(), now(), '', '', '', '')
on conflict (id) do nothing;

insert into public.platform_user_roles (profile_id, role)
values ('50000000-0000-4000-8000-000000000001', 'superadmin');

insert into public.barberias (id, slug, name, status, plan_id, created_by) values
  ('60000000-0000-4000-8000-000000000001', 'p7-barberia-a', 'P7 Barbería A', 'active', (select id from public.plans where code = 'starter'), '50000000-0000-4000-8000-000000000001'),
  ('60000000-0000-4000-8000-000000000002', 'p7-barberia-b', 'P7 Barbería B', 'active', (select id from public.plans where code = 'starter'), '50000000-0000-4000-8000-000000000001');

insert into public.barberia_settings (
  barberia_id, template_id, description, logo_url, hero_title, hero_subtitle,
  seo_title, seo_description, contact_phone, address, city, tiktok_url, is_published
) values
  (
    '60000000-0000-4000-8000-000000000001',
    (select id from public.templates where code = 'urban'),
    'Barbería de barrio con estándar de estudio.',
    'https://cdn.test/logo-a.png',
    'Tu mejor versión empieza aquí',
    'Asesoría, precisión y acabado impecable.',
    'P7 Barbería A · Barbería en Bogotá',
    'Reserva en línea tu corte en P7 Barbería A.',
    '+57 300 555 0101',
    'Carrera 7 # 72-41',
    'Bogotá',
    'https://tiktok.com/@p7a',
    true
  ),
  (
    '60000000-0000-4000-8000-000000000002',
    (select id from public.templates where code = 'classic'),
    null, null, null, null, null, null, null, null, null, null,
    false
  );

insert into public.barberia_domains (barberia_id, hostname, status, is_primary, verified_at) values
  ('60000000-0000-4000-8000-000000000001', 'p7-a.barberias.test', 'active', true, now()),
  ('60000000-0000-4000-8000-000000000002', 'p7-b.barberias.test', 'active', true, now());

insert into public.barberia_memberships (barberia_id, profile_id, role, assigned_by) values
  ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000002', 'admin_barberia', '50000000-0000-4000-8000-000000000001'),
  ('60000000-0000-4000-8000-000000000001', '50000000-0000-4000-8000-000000000003', 'barber', '50000000-0000-4000-8000-000000000002'),
  ('60000000-0000-4000-8000-000000000002', '50000000-0000-4000-8000-000000000004', 'admin_barberia', '50000000-0000-4000-8000-000000000001');

insert into public.services (id, barberia_id, slug, name, price, duration_minutes, sort_order) values
  ('61000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', 'corte-clasico', 'Corte clásico', 30000, 30, 1),
  ('61000000-0000-4000-8000-000000000002', '60000000-0000-4000-8000-000000000001', 'barba-premium', 'Barba premium', 25000, 30, 2);

insert into public.barbers (id, barberia_id, name, specialty, sort_order) values
  ('62000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', 'Mateo Ríos', 'Degradados', 1);

insert into public.barber_services (barberia_id, barber_id, service_id) values
  ('60000000-0000-4000-8000-000000000001', '62000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000001'),
  ('60000000-0000-4000-8000-000000000001', '62000000-0000-4000-8000-000000000001', '61000000-0000-4000-8000-000000000002');

insert into public.business_hours (barberia_id, weekday, opens_at, closes_at)
select '60000000-0000-4000-8000-000000000001', weekday, time '09:00', time '19:00'
from generate_series(1, 6) as weekday;

insert into public.barber_hours (barberia_id, barber_id, weekday, starts_at, ends_at)
select '60000000-0000-4000-8000-000000000001', '62000000-0000-4000-8000-000000000001', weekday, time '09:00', time '19:00'
from generate_series(1, 6) as weekday;

insert into public.barberia_media (barberia_id, kind, public_url, alt_text, sort_order) values
  ('60000000-0000-4000-8000-000000000001', 'gallery', 'https://cdn.test/g1.jpg', 'Degradado', 1);

insert into public.customers (id, barberia_id, full_name, phone) values
  ('63000000-0000-4000-8000-000000000001', '60000000-0000-4000-8000-000000000001', 'Carlos Gómez', '3005550101');

insert into public.appointments (
  id, barberia_id, appointment_number, idempotency_key, customer_id, service_id, barber_id,
  customer_name_snapshot, customer_phone_snapshot, service_name_snapshot, barber_name_snapshot,
  duration_minutes_snapshot, price_snapshot, starts_at, ends_at, status, channel, public_token_hash
) values (
  '64000000-0000-4000-8000-000000000001',
  '60000000-0000-4000-8000-000000000001',
  'CIT-P7-0001',
  '65000000-0000-4000-8000-000000000001',
  '63000000-0000-4000-8000-000000000001',
  '61000000-0000-4000-8000-000000000001',
  '62000000-0000-4000-8000-000000000001',
  'Carlos Gómez', '3005550101', 'Corte clásico', 'Mateo Ríos',
  30, 30000,
  ((current_date + 1) + time '10:00') at time zone 'America/Bogota',
  ((current_date + 1) + time '10:30') at time zone 'America/Bogota',
  'confirmed', 'web', repeat('9', 64)
);

-- Estructura de la migración
select has_column('public', 'barberia_settings', 'hero_title', 'la portada es configurable');
select has_column('public', 'barberia_settings', 'seo_description', 'el SEO es configurable');
select has_column('public', 'barberia_settings', 'color_preset', 'existe la paleta acotada');
select has_column('public', 'barberia_settings', 'tiktok_url', 'se admiten más redes sociales');
select is(
  (select color_preset from public.barberia_settings where barberia_id = '60000000-0000-4000-8000-000000000002'),
  'custom',
  'la paleta por defecto no altera barberías existentes'
);
select throws_ok(
  $$update public.barberia_settings set color_preset = 'neon'
    where barberia_id = '60000000-0000-4000-8000-000000000001'$$,
  '23514',
  null,
  'una paleta inexistente es rechazada por la base de datos'
);
select throws_ok(
  $$update public.barberia_settings set og_image_url = 'javascript:alert(1)'
    where barberia_id = '60000000-0000-4000-8000-000000000001'$$,
  '23514',
  null,
  'las URLs públicas deben ser http o https'
);

-- Contrato público ampliado
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(
  public.resolve_public_barberia('p7-a.barberias.test') #>> '{content,hero_title}',
  'Tu mejor versión empieza aquí',
  'el contrato público expone los textos de portada'
);
select is(
  public.resolve_public_barberia('p7-a.barberias.test') #>> '{seo,title}',
  'P7 Barbería A · Barbería en Bogotá',
  'el contrato público expone el SEO del tenant'
);
select is(
  public.resolve_public_barberia('p7-a.barberias.test') #>> '{contact,tiktok_url}',
  'https://tiktok.com/@p7a',
  'el contrato público expone las redes adicionales'
);
select is(
  public.resolve_public_barberia('p7-a.barberias.test') #>> '{branding,color_preset}',
  'custom',
  'el contrato público expone la paleta elegida'
);
select is(
  public.resolve_public_barberia('p7-b.barberias.test'),
  null::jsonb,
  'una barbería sin publicar sigue oculta al público'
);
reset role;

select ok(
  not has_table_privilege('anon', 'public.barberia_settings', 'select'),
  'anon no lee la configuración de la barbería directamente'
);
select ok(
  not has_table_privilege('anon', 'public.barberia_media', 'select'),
  'anon no enumera las fotografías fuera del contrato público'
);
select ok(
  not has_function_privilege('anon', 'public.set_barberia_template(uuid, text)', 'execute'),
  'anon no puede cambiar el diseño de ninguna barbería'
);
select ok(
  not has_function_privilege('anon', 'public.provision_barberia(text, text, text, text, text, text, uuid)', 'execute'),
  'anon no puede dar de alta barberías'
);

-- Cambiar el template no toca ningún dato operativo
create temporary table p7_before on commit drop as
select
  (select count(*) from public.services where barberia_id = '60000000-0000-4000-8000-000000000001') as services,
  (select count(*) from public.barbers where barberia_id = '60000000-0000-4000-8000-000000000001') as barbers,
  (select count(*) from public.appointments where barberia_id = '60000000-0000-4000-8000-000000000001') as appointments,
  (select count(*) from public.customers where barberia_id = '60000000-0000-4000-8000-000000000001') as customers,
  (select count(*) from public.business_hours where barberia_id = '60000000-0000-4000-8000-000000000001') as hours,
  (select count(*) from public.barberia_media where barberia_id = '60000000-0000-4000-8000-000000000001') as media,
  (select to_jsonb(bs) - 'template_id' - 'updated_at' from public.barberia_settings bs
    where bs.barberia_id = '60000000-0000-4000-8000-000000000001') as settings;

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"50000000-0000-4000-8000-000000000002"}', true);

select is(
  public.set_barberia_template('60000000-0000-4000-8000-000000000001', 'classic') ->> 'previous_template',
  'urban',
  'el cambio de template informa el diseño anterior'
);
select is(
  public.set_barberia_template('60000000-0000-4000-8000-000000000001', 'modern') ->> 'template',
  'modern',
  'el administrador recorre los tres diseños'
);
select throws_ok(
  $$select public.set_barberia_template('60000000-0000-4000-8000-000000000001', 'inexistente')$$,
  '22023',
  'INVALID_TEMPLATE',
  'un diseño inexistente no se puede aplicar'
);
select throws_ok(
  $$select public.set_barberia_template('60000000-0000-4000-8000-000000000002', 'urban')$$,
  '42501',
  'BARBERIA_ADMIN_REQUIRED',
  'admin A no cambia el diseño de la Barbería B'
);
reset role;

select is(
  (select t.code from public.barberia_settings bs
    join public.templates t on t.id = bs.template_id
    where bs.barberia_id = '60000000-0000-4000-8000-000000000002'),
  'classic',
  'el diseño de la Barbería B quedó intacto tras el intento cruzado'
);
select results_eq(
  $$select services, barbers, appointments, customers, hours, media, settings from p7_before$$,
  $$select
      (select count(*) from public.services where barberia_id = '60000000-0000-4000-8000-000000000001'),
      (select count(*) from public.barbers where barberia_id = '60000000-0000-4000-8000-000000000001'),
      (select count(*) from public.appointments where barberia_id = '60000000-0000-4000-8000-000000000001'),
      (select count(*) from public.customers where barberia_id = '60000000-0000-4000-8000-000000000001'),
      (select count(*) from public.business_hours where barberia_id = '60000000-0000-4000-8000-000000000001'),
      (select count(*) from public.barberia_media where barberia_id = '60000000-0000-4000-8000-000000000001'),
      (select to_jsonb(bs) - 'template_id' - 'updated_at' from public.barberia_settings bs
        where bs.barberia_id = '60000000-0000-4000-8000-000000000001')$$,
  'cambiar de diseño no altera servicios, barberos, citas, clientes, horarios, fotos ni configuración'
);
select ok(
  exists (
    select 1 from public.audit_logs
    where barberia_id = '60000000-0000-4000-8000-000000000001'
      and action = 'TEMPLATE_CHANGED'
  ),
  'el cambio de diseño queda auditado'
);

-- Lista de verificación de puesta en marcha
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"50000000-0000-4000-8000-000000000002"}', true);
select is(
  (public.get_barberia_onboarding_status('60000000-0000-4000-8000-000000000001') ->> 'ready_to_publish')::boolean,
  true,
  'la Barbería A cumple todos los pasos obligatorios'
);
select is(
  jsonb_array_length(public.get_barberia_onboarding_status('60000000-0000-4000-8000-000000000001') -> 'steps'),
  10,
  'la lista de verificación cubre los pasos de la puesta en marcha'
);
select throws_ok(
  $$select public.get_barberia_onboarding_status('60000000-0000-4000-8000-000000000002')$$,
  '42501',
  'BARBERIA_ADMIN_REQUIRED',
  'admin A no consulta la puesta en marcha de la Barbería B'
);

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"50000000-0000-4000-8000-000000000004"}', true);
select is(
  (public.get_barberia_onboarding_status('60000000-0000-4000-8000-000000000002') ->> 'ready_to_publish')::boolean,
  false,
  'la Barbería B todavía no puede publicarse'
);
select throws_ok(
  $$select public.set_barberia_publication('60000000-0000-4000-8000-000000000002', true)$$,
  '22023',
  'ONBOARDING_INCOMPLETE',
  'no se publica una barbería con pasos obligatorios pendientes'
);

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"50000000-0000-4000-8000-000000000003"}', true);
select throws_ok(
  $$select public.set_barberia_publication('60000000-0000-4000-8000-000000000001', false)$$,
  '42501',
  'BARBERIA_ADMIN_REQUIRED',
  'un barbero no despublica el sitio'
);

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"50000000-0000-4000-8000-000000000002"}', true);
select is(
  (public.set_barberia_publication('60000000-0000-4000-8000-000000000001', false) ->> 'is_published')::boolean,
  false,
  'el administrador puede despublicar su sitio'
);
select is(
  (public.set_barberia_publication('60000000-0000-4000-8000-000000000001', true) ->> 'is_published')::boolean,
  true,
  'el administrador vuelve a publicar su sitio'
);
select ok(
  (select onboarding_completed_at is not null from public.barberia_settings
    where barberia_id = '60000000-0000-4000-8000-000000000001'),
  'la publicación registra cuándo se completó la puesta en marcha'
);
reset role;

-- Alta de una barbería nueva sin tocar código
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"50000000-0000-4000-8000-000000000002"}', true);
select throws_ok(
  $$select public.provision_barberia('P7 Barbería D', 'p7-barberia-d', 'p7-d.barberias.test')$$,
  '42501',
  'PLATFORM_ADMIN_REQUIRED',
  'un administrador de barbería no da de alta clientes nuevos'
);

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"50000000-0000-4000-8000-000000000001"}', true);
select lives_ok(
  $$select public.provision_barberia(
      'P7 Barbería C', 'p7-barberia-c', 'p7-c.barberias.test', 'modern', 'America/Bogota', 'COP'
    )$$,
  'el administrador de plataforma crea una barbería completa'
);
reset role;

select is(
  (select t.code from public.barberias b
    join public.barberia_settings bs on bs.barberia_id = b.id
    join public.templates t on t.id = bs.template_id
    where b.slug = 'p7-barberia-c'),
  'modern',
  'la barbería nueva nace con el diseño solicitado'
);
select is(
  (select count(*) from public.business_hours bh
    join public.barberias b on b.id = bh.barberia_id
    where b.slug = 'p7-barberia-c'),
  6::bigint,
  'la barbería nueva nace con horario base de lunes a sábado'
);
select is(
  (select count(*) from public.payment_methods pm
    join public.barberias b on b.id = pm.barberia_id
    where b.slug = 'p7-barberia-c'),
  6::bigint,
  'la barbería nueva nace con sus métodos de pago'
);
select is(
  (select count(*) from public.barberia_domains bd
    join public.barberias b on b.id = bd.barberia_id
    where b.slug = 'p7-barberia-c' and bd.status = 'active'),
  1::bigint,
  'la barbería nueva nace con su host resoluble'
);
select ok(
  not (select (public.barberia_onboarding_state(
    (select id from public.barberias where slug = 'p7-barberia-c')
  ) ->> 'ready_to_publish')::boolean),
  'una barbería recién creada no se publica sola'
);

select * from finish();
rollback;
