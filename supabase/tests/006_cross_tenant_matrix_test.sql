begin;

create extension if not exists pgtap with schema extensions;
select no_plan();

-- Etapa 8: matriz de ataque cruzado.
--
-- En lugar de comprobar tablas concretas, estas pruebas recorren TODAS las
-- tablas con `barberia_id` e intentan leer, actualizar y borrar datos de otra
-- barbería. Así, cualquier tabla futura queda cubierta automáticamente: si
-- alguien añade una tabla sin RLS correcta, esta suite falla.

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
) values
  ('00000000-0000-0000-0000-000000000000', '70000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'admin-a-e8@test.invalid', extensions.crypt('t', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Admin A"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '70000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'admin-b-e8@test.invalid', extensions.crypt('t', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Admin B"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '70000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'barber-b-e8@test.invalid', extensions.crypt('t', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Barbero B"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '70000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'nuevo-e8@test.invalid', extensions.crypt('t', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Persona Nueva"}', now(), now(), '', '', '', '')
on conflict (id) do nothing;

insert into public.barberias (id, slug, name, status, plan_id) values
  ('80000000-0000-4000-8000-000000000001', 'e8-barberia-a', 'E8 Barbería A', 'active', (select id from public.plans where code = 'starter')),
  ('80000000-0000-4000-8000-000000000002', 'e8-barberia-b', 'E8 Barbería B', 'active', (select id from public.plans where code = 'starter'));

insert into public.barberia_settings (barberia_id, template_id, description, is_published) values
  ('80000000-0000-4000-8000-000000000001', (select id from public.templates where code='urban'), 'Tenant A', true),
  ('80000000-0000-4000-8000-000000000002', (select id from public.templates where code='modern'), 'Tenant B', true);

insert into public.barberia_domains (barberia_id, hostname, status, is_primary, verified_at) values
  ('80000000-0000-4000-8000-000000000001', 'e8-a.barberias.test', 'active', true, now()),
  ('80000000-0000-4000-8000-000000000002', 'e8-b.barberias.test', 'active', true, now());

insert into public.barberia_memberships (barberia_id, profile_id, role) values
  ('80000000-0000-4000-8000-000000000001', '70000000-0000-4000-8000-000000000001', 'admin_barberia'),
  ('80000000-0000-4000-8000-000000000002', '70000000-0000-4000-8000-000000000002', 'admin_barberia'),
  ('80000000-0000-4000-8000-000000000002', '70000000-0000-4000-8000-000000000003', 'barber');

-- Datos de A que B intentará alcanzar.
insert into public.services (id, barberia_id, slug, name, price, duration_minutes) values
  ('81000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', 'corte', 'Corte', 30000, 30);
insert into public.barbers (id, barberia_id, name) values
  ('82000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', 'Barbero A');
insert into public.barber_services (barberia_id, barber_id, service_id) values
  ('80000000-0000-4000-8000-000000000001', '82000000-0000-4000-8000-000000000001', '81000000-0000-4000-8000-000000000001');
insert into public.business_hours (barberia_id, weekday, opens_at, closes_at)
select '80000000-0000-4000-8000-000000000001', d, time '09:00', time '18:00' from generate_series(0,6) d;
insert into public.barber_hours (barberia_id, barber_id, weekday, starts_at, ends_at)
select '80000000-0000-4000-8000-000000000001', '82000000-0000-4000-8000-000000000001', d, time '09:00', time '18:00' from generate_series(0,6) d;
insert into public.products (id, barberia_id, sku, name, price) values
  ('83000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', 'CERA', 'Cera', 20000);
insert into public.customers (id, barberia_id, full_name, phone) values
  ('84000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', 'Cliente A', '3001112222');
insert into public.barberia_media (barberia_id, kind, public_url) values
  ('80000000-0000-4000-8000-000000000001', 'gallery', 'https://cdn.test/a.jpg');
insert into public.appointments (
  id, barberia_id, appointment_number, idempotency_key, customer_id, service_id, barber_id,
  customer_name_snapshot, customer_phone_snapshot, service_name_snapshot, barber_name_snapshot,
  duration_minutes_snapshot, price_snapshot, starts_at, ends_at, status, channel, public_token_hash
) values (
  '85000000-0000-4000-8000-000000000001', '80000000-0000-4000-8000-000000000001', 'CIT-E8-1',
  '86000000-0000-4000-8000-000000000001', '84000000-0000-4000-8000-000000000001',
  '81000000-0000-4000-8000-000000000001', '82000000-0000-4000-8000-000000000001',
  'Cliente A', '3001112222', 'Corte', 'Barbero A', 30, 30000,
  ((current_date + 1) + time '10:00') at time zone 'America/Bogota',
  ((current_date + 1) + time '10:30') at time zone 'America/Bogota',
  'confirmed', 'web', repeat('a', 64)
);

-- Cuenta cuántas tablas con barberia_id dejan leer filas de otra barbería.
create or replace function pg_temp.fugas_lectura(p_actor uuid, p_victima uuid)
returns bigint
language plpgsql
as $$
declare r record; n bigint; fugas bigint := 0;
begin
  perform set_config('request.jwt.claims',
    json_build_object('role','authenticated','sub',p_actor)::text, true);
  for r in
    select c.relname as t
    from pg_class c
    join pg_namespace ns on ns.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attname = 'barberia_id' and a.attnum > 0
    where ns.nspname = 'public' and c.relkind = 'r'
  loop
    begin
      execute format('select count(*) from public.%I where barberia_id = $1', r.t)
        into n using p_victima;
      if n > 0 then
        raise warning 'fuga de lectura en %', r.t;
        fugas := fugas + 1;
      end if;
    exception when insufficient_privilege then
      null; -- sin permiso también es aislamiento correcto
    end;
  end loop;
  return fugas;
end;
$$;

create or replace function pg_temp.fugas_escritura(p_actor uuid, p_victima uuid)
returns bigint
language plpgsql
as $$
declare r record; n integer; fugas bigint := 0;
begin
  perform set_config('request.jwt.claims',
    json_build_object('role','authenticated','sub',p_actor)::text, true);
  for r in
    select c.relname as t
    from pg_class c
    join pg_namespace ns on ns.oid = c.relnamespace
    join pg_attribute a on a.attrelid = c.oid and a.attname = 'barberia_id' and a.attnum > 0
    where ns.nspname = 'public' and c.relkind = 'r'
  loop
    begin
      execute format('delete from public.%I where barberia_id = $1', r.t) using p_victima;
      get diagnostics n = row_count;
      if n > 0 then
        raise warning 'fuga de borrado en %', r.t;
        fugas := fugas + 1;
      end if;
    exception when others then
      null; -- rechazo por permisos o por integridad referencial
    end;
  end loop;
  return fugas;
end;
$$;

set local role authenticated;

select is(
  pg_temp.fugas_lectura(
    '70000000-0000-4000-8000-000000000002',
    '80000000-0000-4000-8000-000000000001'
  ),
  0::bigint,
  'ninguna tabla con barberia_id deja al admin de B leer datos de A'
);

select is(
  pg_temp.fugas_lectura(
    '70000000-0000-4000-8000-000000000003',
    '80000000-0000-4000-8000-000000000001'
  ),
  0::bigint,
  'ninguna tabla con barberia_id deja al barbero de B leer datos de A'
);

select is(
  pg_temp.fugas_escritura(
    '70000000-0000-4000-8000-000000000002',
    '80000000-0000-4000-8000-000000000001'
  ),
  0::bigint,
  'el admin de B no puede borrar ninguna fila de A'
);

-- Inserciones cruzadas en las tablas más sensibles.
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"70000000-0000-4000-8000-000000000002"}', true);

select throws_ok(
  $$insert into public.services (barberia_id, slug, name, price, duration_minutes)
    values ('80000000-0000-4000-8000-000000000001','intruso','Intruso',1000,30)$$,
  '42501', null, 'admin de B no inserta servicios en A'
);
select throws_ok(
  $$insert into public.barbers (barberia_id, name)
    values ('80000000-0000-4000-8000-000000000001','Intruso')$$,
  '42501', null, 'admin de B no inserta barberos en A'
);
select throws_ok(
  $$insert into public.customers (barberia_id, full_name, phone)
    values ('80000000-0000-4000-8000-000000000001','Intruso','3009998888')$$,
  '42501', null, 'admin de B no inserta clientes en A'
);
select throws_ok(
  $$insert into public.barberia_media (barberia_id, kind, public_url)
    values ('80000000-0000-4000-8000-000000000001','gallery','https://intruso.test/x.jpg')$$,
  '42501', null, 'admin de B no inserta fotografías en A'
);
select throws_ok(
  $$insert into public.barberia_domains (barberia_id, hostname, kind, status)
    values ('80000000-0000-4000-8000-000000000001','intruso.test','custom','pending')$$,
  '42501', null, 'admin de B no registra dominios en A'
);

-- Las RPC con `security definer` son el otro camino posible: deben verificar.
select throws_ok(
  $$select public.get_dashboard_metrics('80000000-0000-4000-8000-000000000001')$$,
  '42501', null, 'el panel de otra barbería no expone métricas'
);
select throws_ok(
  $$select public.get_business_report('80000000-0000-4000-8000-000000000001', current_date, current_date)$$,
  '42501', null, 'los reportes de otra barbería están cerrados'
);
select throws_ok(
  $$select public.get_customer_directory('80000000-0000-4000-8000-000000000001', null, 'recent', 1, 10)$$,
  '42501', null, 'el directorio de clientes de otra barbería está cerrado'
);
select throws_ok(
  $$select public.get_sales_history('80000000-0000-4000-8000-000000000001', current_date, current_date, null, null, null, null, 1, 10)$$,
  '42501', null, 'el historial de ventas de otra barbería está cerrado'
);
select is(
  (select count(*) from public.get_agenda_for_date('80000000-0000-4000-8000-000000000001', current_date + 1)),
  0::bigint,
  'la agenda de otra barbería se resuelve vacía'
);
reset role;

-- La agenda propia sí devuelve la cita: el aislamiento no rompe el caso legítimo.
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"70000000-0000-4000-8000-000000000001"}', true);
select is(
  (select count(*) from public.get_agenda_for_date('80000000-0000-4000-8000-000000000001', current_date + 1)),
  1::bigint,
  'el admin de A sí ve su propia agenda'
);
reset role;

-- La reserva pública sólo puede combinar host y servicio del mismo tenant.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(
  (select count(*) from public.get_available_slots('e8-b.barberias.test', '81000000-0000-4000-8000-000000000001', current_date + 1, null)),
  0::bigint,
  'el host de B con un servicio de A no ofrece disponibilidad'
);
select ok(
  not has_function_privilege('anon', 'public.book_public_appointment(text, uuid, uuid, timestamptz, text, text, text, uuid)', 'execute'),
  'anon no puede invocar la reserva directamente: sólo la Edge Function'
);
select is(
  public.resolve_public_barberia('e8-b.barberias.test') ->> 'id',
  '80000000-0000-4000-8000-000000000002',
  'cada host resuelve únicamente su propia barbería'
);
reset role;

-- Gestión de accesos (Etapa 8).
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"70000000-0000-4000-8000-000000000001"}', true);

select is(
  jsonb_array_length(public.list_barberia_access('80000000-0000-4000-8000-000000000001')),
  1,
  'el administrador ve su propio equipo'
);
select throws_ok(
  $$select public.list_barberia_access('80000000-0000-4000-8000-000000000002')$$,
  '42501', 'BARBERIA_ADMIN_REQUIRED',
  'no se puede listar el equipo de otra barbería'
);
select throws_ok(
  $$select public.grant_barberia_access('80000000-0000-4000-8000-000000000002','nuevo-e8@test.invalid','barber')$$,
  '42501', 'BARBERIA_ADMIN_REQUIRED',
  'no se puede conceder acceso en otra barbería'
);
select throws_ok(
  $$select public.grant_barberia_access('80000000-0000-4000-8000-000000000001','no-existe@test.invalid','barber')$$,
  'P0002', 'USER_NOT_REGISTERED',
  'no se concede acceso a un correo sin cuenta'
);
select throws_ok(
  $$select public.grant_barberia_access('80000000-0000-4000-8000-000000000001','no-es-un-correo','barber')$$,
  '22023', 'INVALID_EMAIL',
  'se rechaza un correo mal formado'
);
select is(
  public.grant_barberia_access('80000000-0000-4000-8000-000000000001','nuevo-e8@test.invalid','barber') ->> 'reactivated',
  'false',
  'se concede acceso a una cuenta registrada'
);
select is(
  jsonb_array_length(public.list_barberia_access('80000000-0000-4000-8000-000000000001')),
  2,
  'el equipo refleja el acceso nuevo'
);
reset role;

select is(
  (select count(*) from public.barberia_memberships
    where barberia_id = '80000000-0000-4000-8000-000000000001'
      and profile_id = '70000000-0000-4000-8000-000000000004' and is_active),
  1::bigint,
  'la membresía queda activa en la barbería correcta'
);

-- El nuevo barbero ve su barbería y sigue sin ver la otra.
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"70000000-0000-4000-8000-000000000004"}', true);
select is(
  (select count(*) from public.barberias),
  1::bigint,
  'el acceso concedido alcanza exactamente una barbería'
);
reset role;

-- Retirar el acceso conserva el histórico y protege al último administrador.
set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"70000000-0000-4000-8000-000000000001"}', true);
select throws_ok(
  format($$select public.revoke_barberia_access('80000000-0000-4000-8000-000000000001', '%s')$$,
    (select id from public.barberia_memberships
      where barberia_id = '80000000-0000-4000-8000-000000000001'
        and profile_id = '70000000-0000-4000-8000-000000000001')),
  '23514', 'LAST_ADMIN_CANNOT_BE_REMOVED',
  'no se puede retirar al único administrador activo'
);
select lives_ok(
  format($$select public.revoke_barberia_access('80000000-0000-4000-8000-000000000001', '%s')$$,
    (select id from public.barberia_memberships
      where barberia_id = '80000000-0000-4000-8000-000000000001'
        and profile_id = '70000000-0000-4000-8000-000000000004')),
  'se retira el acceso de un barbero'
);
reset role;

select is(
  (select is_active from public.barberia_memberships
    where barberia_id = '80000000-0000-4000-8000-000000000001'
      and profile_id = '70000000-0000-4000-8000-000000000004'),
  false,
  'retirar acceso desactiva la membresía en lugar de borrarla'
);
select ok(
  exists (select 1 from public.audit_logs
    where barberia_id = '80000000-0000-4000-8000-000000000001'
      and action in ('ACCESS_GRANTED', 'ACCESS_REVOKED')),
  'conceder y retirar accesos queda auditado'
);

select * from finish();
rollback;
