begin;

create extension if not exists pgtap with schema extensions;
select plan(28);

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
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'superadmin@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Super Admin"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'admin-a@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Admin Barbería A"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'barber-a@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Barbero A"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'admin-b@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Admin Barbería B"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'barber-b@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Barbero B"}', now(), now(), '', '', '', ''),
  ('00000000-0000-0000-0000-000000000000', '10000000-0000-4000-8000-000000000006', 'authenticated', 'authenticated', 'outsider@test.invalid', extensions.crypt('test', extensions.gen_salt('bf')), now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Usuario Externo"}', now(), now(), '', '', '', '')
on conflict (id) do nothing;

insert into public.platform_user_roles (profile_id, role)
values ('10000000-0000-4000-8000-000000000001', 'superadmin');

insert into public.barberias (id, slug, name, status, plan_id, created_by) values
  ('20000000-0000-4000-8000-000000000001', 'barberia-a', 'Barbería A', 'active', (select id from public.plans where code = 'starter'), '10000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000002', 'barberia-b', 'Barbería B', 'active', (select id from public.plans where code = 'starter'), '10000000-0000-4000-8000-000000000001');

insert into public.barberia_settings (
  barberia_id,
  template_id,
  tagline,
  is_published
) values
  ('20000000-0000-4000-8000-000000000001', (select id from public.templates where code = 'urban'), 'Tenant A', true),
  ('20000000-0000-4000-8000-000000000002', (select id from public.templates where code = 'classic'), 'Tenant B', false);

insert into public.barberia_domains (
  barberia_id,
  hostname,
  status,
  is_primary,
  verified_at
) values
  ('20000000-0000-4000-8000-000000000001', 'a.barberias.test', 'active', true, now()),
  ('20000000-0000-4000-8000-000000000002', 'b.barberias.test', 'active', true, now());

insert into public.barberia_memberships (barberia_id, profile_id, role, assigned_by) values
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000002', 'admin_barberia', '10000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000003', 'barber', '10000000-0000-4000-8000-000000000002'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000004', 'admin_barberia', '10000000-0000-4000-8000-000000000001'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000005', 'barber', '10000000-0000-4000-8000-000000000004');

select is(public.phone_key('+57 300 123 4567'), '3001234567', 'phone_key normaliza celular colombiano');
select is((select count(*) from public.templates), 3::bigint, 'se instalan los tres templates');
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
  'todas las tablas públicas de aplicación tienen RLS'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000002"}', true);

select is((select count(*) from public.barberias), 1::bigint, 'admin A solo ve una barbería');
select is((select name from public.barberias), 'Barbería A', 'admin A ve su tenant');
select is((select count(*) from public.barberia_settings where barberia_id = '20000000-0000-4000-8000-000000000002'), 0::bigint, 'admin A no ve configuración de B');
select is((select count(*) from public.barberia_memberships), 2::bigint, 'admin A solo ve membresías de A');

update public.barberia_settings set tagline = 'Actualizada por A' where barberia_id = '20000000-0000-4000-8000-000000000001';
select is((select tagline from public.barberia_settings), 'Actualizada por A', 'admin A actualiza su configuración');

update public.barberia_settings set tagline = 'Ataque cruzado' where barberia_id = '20000000-0000-4000-8000-000000000002';
reset role;
select is((select tagline from public.barberia_settings where barberia_id = '20000000-0000-4000-8000-000000000002'), 'Tenant B', 'RLS bloquea update cruzado de A');

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok(
  $$insert into public.barberia_memberships (barberia_id, profile_id, role)
    values ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000006', 'barber')$$,
  '42501',
  null,
  'admin A no inserta membresías en B'
);
select is((select count(*) from public.profiles where id = '10000000-0000-4000-8000-000000000002'), 1::bigint, 'admin A lee su perfil');
select is((select count(*) from public.profiles where id = '10000000-0000-4000-8000-000000000003'), 1::bigint, 'admin A lee perfil del barbero A');
select is((select count(*) from public.profiles where id = '10000000-0000-4000-8000-000000000005'), 0::bigint, 'admin A no lee perfil del barbero B');

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000003"}', true);
select is((select count(*) from public.barberias), 1::bigint, 'barbero A ve su barbería');
update public.barberia_settings set tagline = 'Ataque barbero' where barberia_id = '20000000-0000-4000-8000-000000000001';
reset role;
select is((select tagline from public.barberia_settings where barberia_id = '20000000-0000-4000-8000-000000000001'), 'Actualizada por A', 'barbero no modifica configuración');

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000003"}', true);
select is((select count(*) from public.profiles where id = '10000000-0000-4000-8000-000000000003'), 1::bigint, 'barbero lee su perfil');
select is((select count(*) from public.profiles where id = '10000000-0000-4000-8000-000000000002'), 0::bigint, 'barbero no enumera perfiles de compañeros');

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000004"}', true);
select is((select name from public.barberias), 'Barbería B', 'admin B solo ve su tenant');

select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000006"}', true);
select is((select count(*) from public.barberias), 0::bigint, 'usuario sin membresía no ve barberías');
select is((select count(*) from public.profiles), 1::bigint, 'usuario sin membresía solo ve su perfil');
reset role;

select ok(not has_table_privilege('anon', 'public.barberias', 'select'), 'anon no tiene SELECT sobre barberías');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(public.resolve_public_barberia('a.barberias.test') ->> 'name', 'Barbería A', 'resolver público devuelve tenant publicado');
select is(public.resolve_public_barberia('b.barberias.test'), null::jsonb, 'resolver público oculta tenant no publicado');
reset role;

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000001"}', true);
select is(
  (select count(*) from public.barberias where slug in ('barberia-a', 'barberia-b')),
  2::bigint,
  'superadmin ve ambos tenants de aislamiento'
);
select lives_ok(
  $$select public.create_barberia('Barbería C', 'barberia-c', 'c.barberias.test', 'modern', '10000000-0000-4000-8000-000000000001')$$,
  'superadmin crea tenant completo mediante RPC'
);
reset role;
select is(
  (select count(*) from public.barberias where slug in ('barberia-a', 'barberia-b', 'barberia-c')),
  3::bigint,
  'RPC creó la tercera barbería del escenario'
);

set local role authenticated;
select set_config('request.jwt.claims', '{"role":"authenticated","sub":"10000000-0000-4000-8000-000000000002"}', true);
select throws_ok(
  $$select public.create_barberia('Barbería D', 'barberia-d', 'd.barberias.test')$$,
  '42501',
  'PLATFORM_ADMIN_REQUIRED',
  'admin de tenant no crea barberías de plataforma'
);
reset role;

select ok((select count(*) from public.audit_logs) > 0, 'operaciones críticas dejan auditoría');

select * from finish();
rollback;
