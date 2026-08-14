begin;

create extension if not exists pgtap with schema extensions;
select plan(38);

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
) values
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'admin-a@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Admin A"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'barber-a@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Barbero A"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'admin-b@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Admin B"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'barber-b@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Barbero B"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'outsider@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Externo"}', now(), now(), '', '', '', '');

insert into public.barberias (id, slug, name, status, plan_id, created_by) values
  ('20000000-0000-4000-8000-000000000001', 'agenda-a', 'Agenda A', 'active', (select id from public.plans where code = 'starter'), '10000000-0000-4000-8000-000000000002'),
  ('20000000-0000-4000-8000-000000000002', 'agenda-b', 'Agenda B', 'active', (select id from public.plans where code = 'starter'), '10000000-0000-4000-8000-000000000004');

insert into public.barberia_memberships (barberia_id, profile_id, role, assigned_by) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'admin_barberia', '10000000-0000-4000-8000-000000000002'),
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'barber', '10000000-0000-4000-8000-000000000002'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 'admin_barberia', '10000000-0000-4000-8000-000000000004'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000005', 'barber', '10000000-0000-4000-8000-000000000004');

insert into public.barberia_settings (
  barberia_id, template_id, tagline, is_published, minimum_notice_minutes,
  booking_horizon_days, slot_interval_minutes
) values
  ('20000000-0000-4000-8000-000000000001', (select id from public.templates where code = 'urban'), 'Agenda pública A', true, 0, 365, 30),
  ('20000000-0000-4000-8000-000000000002', (select id from public.templates where code = 'classic'), 'Agenda pública B', true, 0, 365, 30);

insert into public.barberia_domains (barberia_id, hostname, status, is_primary, verified_at) values
  ('20000000-0000-4000-8000-000000000001', 'agenda-a.barberias.test', 'active', true, now()),
  ('20000000-0000-4000-8000-000000000002', 'agenda-b.barberias.test', 'active', true, now());

insert into public.services (id, barberia_id, slug, name, price, duration_minutes) values
  ('30000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', 'corte-a', 'Corte A', 25000, 30),
  ('30000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', 'corte-b', 'Corte B', 30000, 30);

insert into public.barbers (id, barberia_id, profile_id, name) values
  ('40000000-0000-4000-8000-000000000001', '20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'Barbero A'),
  ('40000000-0000-4000-8000-000000000002', '20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000005', 'Barbero B');

insert into public.barber_services (barberia_id, barber_id, service_id) values
  ('20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000002', '30000000-0000-4000-8000-000000000002');

create temporary table test_schedule_context as
select
  current_date + case
    when mod(8 - extract(dow from current_date)::integer, 7) = 0 then 7
    else mod(8 - extract(dow from current_date)::integer, 7)
  end as slot_date;

alter table test_schedule_context add column weekday smallint;
alter table test_schedule_context add column starts_at timestamptz;
alter table test_schedule_context add column appointment_id uuid;
update test_schedule_context
set weekday = extract(dow from slot_date)::smallint,
    starts_at = (slot_date + time '10:00') at time zone 'America/Bogota';
grant select on test_schedule_context to anon, authenticated, service_role;

insert into public.business_hours (barberia_id, weekday, opens_at, closes_at) values
  ('20000000-0000-4000-8000-000000000001', (select weekday from test_schedule_context), '09:00', '13:00'),
  ('20000000-0000-4000-8000-000000000002', (select weekday from test_schedule_context), '09:00', '13:00');
insert into public.barber_hours (barberia_id, barber_id, weekday, starts_at, ends_at) values
  ('20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', (select weekday from test_schedule_context), '09:00', '13:00'),
  ('20000000-0000-4000-8000-000000000002', '40000000-0000-4000-8000-000000000002', (select weekday from test_schedule_context), '09:00', '13:00');
insert into public.schedule_blocks (barberia_id, barber_id, block_type, starts_at, ends_at) values (
  '20000000-0000-4000-8000-000000000001',
  '40000000-0000-4000-8000-000000000001',
  'break',
  ((select slot_date from test_schedule_context) + time '09:00') at time zone 'America/Bogota',
  ((select slot_date from test_schedule_context) + time '09:30') at time zone 'America/Bogota'
);

select ok(
  not exists (
    select 1
    from pg_catalog.pg_class c
    join pg_catalog.pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public'
      and c.relkind = 'r'
      and c.relname not like 'spatial_ref_sys'
      and not c.relrowsecurity
  ),
  'todas las tablas del núcleo de agenda tienen RLS'
);

select throws_ok(
  $$insert into public.barber_services (barberia_id, barber_id, service_id)
    values ('20000000-0000-4000-8000-000000000001', '40000000-0000-4000-8000-000000000001', '30000000-0000-4000-8000-000000000002')$$,
  '23503', null, 'FK compuesta impide asociar un servicio de B a un barbero de A'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000002"}', true);
select is((select count(*) from public.services), 1::bigint, 'admin A solo ve servicios de A');
select is((select count(*) from public.barbers), 1::bigint, 'admin A solo ve barberos de A');
select is((select count(*) from public.services where barberia_id = '20000000-0000-4000-8000-000000000002'), 0::bigint, 'admin A no enumera servicios de B');
select lives_ok(
  $$insert into public.services (barberia_id, slug, name, price, duration_minutes)
    values ('20000000-0000-4000-8000-000000000001', 'barba-a', 'Barba A', 15000, 30)$$,
  'admin A crea servicios en A'
);
select throws_ok(
  $$insert into public.services (barberia_id, slug, name, price, duration_minutes)
    values ('20000000-0000-4000-8000-000000000002', 'ataque-a-b', 'Ataque', 1, 30)$$,
  '42501', null, 'RLS bloquea creación cruzada A hacia B'
);

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000003"}', true);
select is((select count(*) from public.services), 2::bigint, 'barbero A lee el catálogo de A');
update public.services set price = 1 where id = '30000000-0000-4000-8000-000000000001';
reset role;
select is((select price from public.services where id = '30000000-0000-4000-8000-000000000001'), 25000::numeric, 'barbero A no modifica servicios');

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000004"}', true);
select is((select name from public.services), 'Corte B', 'admin B solo ve su servicio');
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000006"}', true);
select is((select count(*) from public.services), 0::bigint, 'usuario sin membresía no ve servicios');
reset role;

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(public.resolve_public_barberia('agenda-a.barberias.test') ->> 'name', 'Agenda A', 'resolver público identifica A');
select is(jsonb_array_length(public.resolve_public_barberia('agenda-a.barberias.test') -> 'services'), 2, 'resolver público publica servicios activos de A');
select is(jsonb_array_length(public.resolve_public_barberia('agenda-a.barberias.test') -> 'barbers'), 1, 'resolver público publica barberos activos de A');
select is(
  (select count(*) from public.get_available_slots(
    'agenda-a.barberias.test',
    '30000000-0000-4000-8000-000000000002',
    (select slot_date from test_schedule_context)
  )),
  0::bigint,
  'un servicio de B no produce slots bajo el dominio de A'
);
select is(
  (select count(*) from public.get_available_slots(
    'agenda-a.barberias.test',
    '30000000-0000-4000-8000-000000000001',
    (select slot_date from test_schedule_context),
    '40000000-0000-4000-8000-000000000001'
  ) where starts_at = ((select slot_date from test_schedule_context) + time '09:00') at time zone 'America/Bogota'),
  0::bigint,
  'los bloqueos eliminan slots públicos'
);
select is(
  (select count(*) from public.get_available_slots(
    'agenda-a.barberias.test',
    '30000000-0000-4000-8000-000000000001',
    (select slot_date from test_schedule_context),
    '40000000-0000-4000-8000-000000000001'
  ) where starts_at = (select starts_at from test_schedule_context)),
  1::bigint,
  'un slot libre se publica una sola vez'
);
select ok(
  not has_function_privilege('anon', 'public.book_public_appointment(text,uuid,uuid,timestamptz,text,text,text,uuid)', 'execute'),
  'anon no puede invocar la reserva privilegiada directamente'
);
reset role;

set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select lives_ok(
  $call$select public.book_public_appointment(
    'agenda-a.barberias.test',
    '30000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001',
    (select starts_at from test_schedule_context),
    'Cliente Compartido', '+57 300 123 4567', 'Primera cita',
    '50000000-0000-4000-8000-000000000001'
  )$call$,
  'service role crea una reserva pública validada'
);
reset role;
select is((select count(*) from public.appointments where barberia_id = '20000000-0000-4000-8000-000000000001'), 1::bigint, 'la reserva queda en A');
select is(
  (select count(*)
   from public.appointment_history ah
   join public.appointments a on a.id = ah.appointment_id
   where a.idempotency_key = '50000000-0000-4000-8000-000000000001'
     and ah.new_status = 'pending'),
  1::bigint,
  'la reserva genera historial inicial'
);
update test_schedule_context
set appointment_id = (
  select id
  from public.appointments
  where idempotency_key = '50000000-0000-4000-8000-000000000001'
);

set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select is(
  public.book_public_appointment(
    'agenda-a.barberias.test',
    '30000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001',
    (select starts_at from test_schedule_context),
    'Cliente Compartido', '+57 300 123 4567', 'Reintento',
    '50000000-0000-4000-8000-000000000001'
  ) ->> 'idempotent_replay',
  'true',
  'la misma llave responde como repetición idempotente'
);
reset role;
select is(
  (select count(*) from public.appointments
   where idempotency_key = '50000000-0000-4000-8000-000000000001'),
  1::bigint,
  'el reintento no duplica la cita'
);

set local role service_role;
select set_config('request.jwt.claims', '{"role":"service_role"}', true);
select throws_ok(
  $call$select public.book_public_appointment(
    'agenda-a.barberias.test',
    '30000000-0000-4000-8000-000000000001',
    '40000000-0000-4000-8000-000000000001',
    (select starts_at from test_schedule_context),
    'Segundo Cliente', '+57 301 123 4567', null,
    '50000000-0000-4000-8000-000000000002'
  )$call$,
  'P0001', 'SLOT_UNAVAILABLE', 'no se permite doble reserva del mismo barbero'
);
select lives_ok(
  $$insert into public.customers (barberia_id, full_name, phone)
    values ('20000000-0000-4000-8000-000000000002', 'Cliente Compartido', '+57 300 123 4567')$$,
  'el mismo teléfono puede existir de forma independiente en B'
);
reset role;
select is((select count(*) from public.customers where phone_key = '3001234567'), 2::bigint, 'la identidad de cliente está acotada por tenant');

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000002"}', true);
select is((select count(*) from public.appointments), 1::bigint, 'admin A ve la cita de A');
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000004"}', true);
select is((select count(*) from public.appointments), 0::bigint, 'admin B no ve citas de A');
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000003"}', true);
select is((select count(*) from public.appointments), 1::bigint, 'barbero A ve su cita asignada');
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000005"}', true);
select is((select count(*) from public.appointments), 0::bigint, 'barbero B no ve citas de A');

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000002"}', true);
select lives_ok(
  $$select public.transition_appointment(
    (select id from public.appointments where idempotency_key = '50000000-0000-4000-8000-000000000001'),
    'confirmed', 'Confirmada por A'
  )$$,
  'admin A confirma la cita'
);
select is((select status::text from public.appointments), 'confirmed', 'la cita queda confirmada');

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000003"}', true);
select lives_ok(
  $$select public.transition_appointment(
    (select id from public.appointments where idempotency_key = '50000000-0000-4000-8000-000000000001'),
    'attended', 'Servicio completado'
  )$$,
  'el barbero asignado marca la cita atendida'
);
reset role;
select is((select total_visits from public.customers where barberia_id = '20000000-0000-4000-8000-000000000001'), 1, 'atender incrementa las visitas del cliente');
select is(
  (select jsonb_object_agg(new_status::text, coalesce(previous_status::text, 'null'))
   from public.appointment_history
   where appointment_id = (select appointment_id from test_schedule_context)),
  '{"attended":"confirmed","confirmed":"pending","pending":"null"}'::jsonb,
  'el historial conserva todas las transiciones'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000005"}', true);
select throws_ok(
  $$select public.transition_appointment(
    (select appointment_id from test_schedule_context),
    'no_show', null
  )$$,
  '42501', 'APPOINTMENT_ACCESS_DENIED', 'barbero B no cambia citas de A'
);
reset role;

insert into public.appointments (
  barberia_id, appointment_number, idempotency_key, customer_id, service_id,
  barber_id, customer_name_snapshot, customer_phone_snapshot, service_name_snapshot,
  barber_name_snapshot, duration_minutes_snapshot, price_snapshot, starts_at, ends_at,
  status, public_token_hash
) values (
  '20000000-0000-4000-8000-000000000001',
  'CIT-TZ-LATE',
  '50000000-0000-4000-8000-000000000099',
  (select id from public.customers where barberia_id = '20000000-0000-4000-8000-000000000001'),
  '30000000-0000-4000-8000-000000000001',
  '40000000-0000-4000-8000-000000000001',
  'Cliente Compartido',
  '3001234567',
  'Corte A',
  'Barbero A',
  30,
  25000,
  ((select slot_date from test_schedule_context) + time '23:30') at time zone 'America/Bogota',
  (((select slot_date from test_schedule_context) + 1) + time '00:00') at time zone 'America/Bogota',
  'attended',
  repeat('d', 64)
);

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000002"}', true);
select is(
  (select count(*) from public.get_agenda_for_date(
    '20000000-0000-4000-8000-000000000001',
    (select slot_date from test_schedule_context)
  )),
  2::bigint,
  'la agenda usa la fecha local de la barbería e incluye una cita a las 23:30'
);
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000004"}', true);
select is(
  (select count(*) from public.get_agenda_for_date(
    '20000000-0000-4000-8000-000000000001',
    (select slot_date from test_schedule_context)
  )),
  0::bigint,
  'RLS mantiene oculta la agenda de A para admin B'
);
reset role;

select * from finish();
rollback;
