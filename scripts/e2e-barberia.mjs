/**
 * Ciclo de vida completo de una barbería, contra PostgreSQL local.
 *
 * Recorre lo que hace un cliente real desde cero: alta, configuración, equipo,
 * publicación, sitio público, reserva, agenda, cobro y reportes, comprobando
 * además que nada de eso se filtra a otra barbería.
 *
 * Es el procedimiento de verificación de la Etapa 8: si algo se rompe en el
 * camino de un cliente nuevo, este script falla.
 *
 * Uso: PGHOST=/tmp PGPORT=55432 PGUSER=postgres npm run e2e:local
 */
import { spawnSync } from 'node:child_process';

const env = {
  ...process.env,
  PGHOST: process.env.PGHOST || '/tmp',
  PGPORT: process.env.PGPORT || '55432',
  PGUSER: process.env.PGUSER || 'postgres',
  PGOPTIONS: '--search_path=public,extensions',
};
const database = process.env.PGDATABASE_TEST || 'barberias_local_test';

let passed = 0;
let failed = 0;

function sql(query) {
  const result = spawnSync('psql', ['-X', '-q', '-A', '-t', '-d', database, '-c', query], {
    encoding: 'utf8',
    env,
  });
  if (result.status !== 0) throw new Error(result.stderr.trim());
  return result.stdout.trim();
}

/** Última línea con contenido: psql también imprime el resultado de set_config. */
function lastValue(output) {
  const lines = output.split('\n').filter((line) => line.trim() !== '');
  return (lines.at(-1) ?? '').trim();
}

/** Ejecuta como un usuario autenticado concreto, igual que lo haría PostgREST. */
function asUser(userId, query) {
  return lastValue(
    sql(
      `set local role authenticated;
       select set_config('request.jwt.claims', '{"role":"authenticated","sub":"${userId}"}', true);
       ${query}`,
    ),
  );
}

function asAnon(query) {
  return lastValue(
    sql(
      `set local role anon;
       select set_config('request.jwt.claims', '{"role":"anon"}', true);
       ${query}`,
    ),
  );
}

function check(label, actual, expected) {
  const ok = String(actual) === String(expected);
  if (ok) {
    passed += 1;
    console.log(`  ✓ ${label}`);
  } else {
    failed += 1;
    console.log(`  ✗ ${label}\n      esperado: ${expected}\n      obtenido: ${actual}`);
  }
}

function section(title) {
  console.log(`\n${title}`);
}

const SUPERADMIN = 'a0000000-0000-4000-8000-000000000003';
const OWNER = 'a0000000-0000-4000-8000-000000000004';
const HOST = 'e2e-navaja.localhost';
const SLUG = 'navaja-e2e';

/**
 * Borra por completo el escenario. Desactiva los triggers porque la auditoría
 * intentaría escribir una fila que referencia la barbería ya eliminada.
 */
function limpiarEscenario(slug) {
  sql(`
    do $$
    declare v_id uuid;
    begin
      select id into v_id from public.barberias where slug = '${slug}';
      if v_id is null then return; end if;
      set session_replication_role = replica;
      delete from public.sale_payments where barberia_id = v_id;
      delete from public.sale_items where barberia_id = v_id;
      delete from public.sales where barberia_id = v_id;
      delete from public.appointment_history where barberia_id = v_id;
      delete from public.appointments where barberia_id = v_id;
      delete from public.customers where barberia_id = v_id;
      delete from public.barber_hours where barberia_id = v_id;
      delete from public.barber_services where barberia_id = v_id;
      delete from public.barbers where barberia_id = v_id;
      delete from public.services where barberia_id = v_id;
      delete from public.business_hours where barberia_id = v_id;
      delete from public.payment_methods where barberia_id = v_id;
      delete from public.barberia_media where barberia_id = v_id;
      delete from public.barberia_domains where barberia_id = v_id;
      delete from public.barberia_memberships where barberia_id = v_id;
      delete from public.barberia_settings where barberia_id = v_id;
      delete from public.barberia_counters where barberia_id = v_id;
      delete from public.audit_logs where barberia_id = v_id;
      delete from public.barberias where id = v_id;
      set session_replication_role = origin;
    end $$;
  `);
}

console.log('Ciclo de vida completo de una barbería (PostgreSQL local)');

// El escenario es desechable: se parte siempre de cero.
limpiarEscenario(SLUG);

// --- Alta -------------------------------------------------------------------
section('1. Alta de la barbería');

// El administrador de plataforma da de alta la barbería.
const barberiaId = asUser(
  SUPERADMIN,
  `select public.provision_barberia(
     'Navaja E2E', '${SLUG}', '${HOST}', 'classic', 'America/Bogota', 'COP'
   ) ->> 'barberia_id';`,
);

if (!/^[0-9a-f-]{36}$/.test(barberiaId)) {
  console.error('No se pudo dar de alta la barbería:', barberiaId);
  process.exit(1);
}

// Cede la administración al dueño real de la barbería.
asUser(
  SUPERADMIN,
  `select public.grant_barberia_access('${barberiaId}', 'admin@studio.localhost', 'admin_barberia');`,
);

console.log(`  ✓ barbería creada: ${barberiaId}`);
passed += 1;

try {
  check(
    'nace con horario base de lunes a sábado',
    sql(`select count(*) from public.business_hours where barberia_id = '${barberiaId}'`),
    6,
  );
  check(
    'nace con sus métodos de pago',
    sql(`select count(*) from public.payment_methods where barberia_id = '${barberiaId}'`),
    6,
  );
  check(
    'el dueño recibe acceso de administrador',
    asUser(
      OWNER,
      `select count(*) from public.barberia_memberships
       where barberia_id = '${barberiaId}' and profile_id = '${OWNER}' and is_active`,
    ),
    1,
  );
  check(
    'todavía no es publicable: faltan pasos',
    sql(`select public.barberia_onboarding_state('${barberiaId}') ->> 'ready_to_publish'`),
    'false',
  );
  check(
    'el sitio público aún no resuelve',
    asAnon(`select coalesce(public.resolve_public_barberia('${HOST}')::text,'null')`),
    'null',
  );

  // --- Configuración --------------------------------------------------------
  section('2. Configuración por el dueño, sin tocar código');
  asUser(
    OWNER,
    `update public.barberia_settings set
       description = 'Barbería de prueba integral',
       logo_url = 'https://cdn.test/navaja-logo.png',
       hero_image_url = 'https://cdn.test/navaja-hero.jpg',
       contact_phone = '+57 300 555 0303',
       whatsapp_phone = '+57 300 555 0303',
       address = 'Calle 10 # 5-20', city = 'Cali', department = 'Valle del Cauca'
     where barberia_id = '${barberiaId}';`,
  );
  const servicio = asUser(
    OWNER,
    `insert into public.services (barberia_id, slug, name, price, duration_minutes)
     values ('${barberiaId}', 'corte-navaja', 'Corte navaja', 35000, 30) returning id;`,
  );
  const barbero = asUser(
    OWNER,
    `insert into public.barbers (barberia_id, name, specialty)
     values ('${barberiaId}', 'Rocío Alzate', 'Corte y color') returning id;`,
  );
  asUser(
    OWNER,
    `insert into public.barber_services (barberia_id, barber_id, service_id)
       values ('${barberiaId}', '${barbero}', '${servicio}');
     insert into public.barber_hours (barberia_id, barber_id, weekday, starts_at, ends_at)
       select '${barberiaId}', '${barbero}', d, time '09:00', time '18:00' from generate_series(1,6) d;`,
  );
  check('el servicio queda creado por el propio dueño', servicio.length, 36);
  check('el barbero queda creado por el propio dueño', barbero.length, 36);
  check(
    'ahora sí es publicable',
    sql(`select public.barberia_onboarding_state('${barberiaId}') ->> 'ready_to_publish'`),
    'true',
  );

  // --- Publicación ----------------------------------------------------------
  section('3. Publicación del sitio');
  asUser(OWNER, `select public.set_barberia_publication('${barberiaId}', true);`);
  check(
    'el sitio público resuelve por su host',
    asAnon(`select public.resolve_public_barberia('${HOST}') ->> 'name'`),
    'Navaja E2E',
  );
  check(
    'sirve el diseño elegido',
    asAnon(`select public.resolve_public_barberia('${HOST}') #>> '{template,code}'`),
    'classic',
  );
  check(
    'publica el servicio real',
    asAnon(`select jsonb_array_length(public.resolve_public_barberia('${HOST}') -> 'services')`),
    1,
  );

  // --- Reserva pública ------------------------------------------------------
  section('4. Reserva desde el sitio público');
  const proximoLunes = sql(
    `select (current_date + ((8 - extract(dow from current_date)::int) % 7 + case when extract(dow from current_date)::int = 1 then 7 else 0 end))::date`,
  );
  const slots = asAnon(
    `select count(*) from public.get_available_slots('${HOST}', '${servicio}', '${proximoLunes}', null)`,
  );
  check('hay disponibilidad publicada', Number(slots) > 0, true);

  const primerSlot = asAnon(
    `select min(starts_at)::text from public.get_available_slots('${HOST}', '${servicio}', '${proximoLunes}', null)`,
  );
  const reserva = sql(
    `select public.book_public_appointment('${HOST}', '${servicio}', '${barbero}',
       '${primerSlot}'::timestamptz, 'Cliente E2E', '3005551234', null, gen_random_uuid()
     ) ->> 'appointment_number';`,
  );
  check('la reserva se crea', reserva.startsWith('CIT-'), true);

  const traslape = lastValue(
    sql(
      `create or replace function pg_temp.intenta_reservar() returns text
       language plpgsql as $fn$
       begin
         perform public.book_public_appointment('${HOST}', '${servicio}', '${barbero}',
           '${primerSlot}'::timestamptz, 'Otro Cliente', '3005559999', null, gen_random_uuid());
         return 'PERMITIDO';
       exception when others then return 'RECHAZADO:' || sqlerrm;
       end $fn$;
       select pg_temp.intenta_reservar();`,
    ),
  );
  check('se impide la doble reserva del mismo turno', traslape.startsWith('RECHAZADO'), true);

  const idem = 'aaaaaaaa-0000-4000-8000-00000000e2e1';
  sql(
    `select public.book_public_appointment('${HOST}', '${servicio}', '${barbero}',
       ('${primerSlot}'::timestamptz + interval '1 hour'), 'Cliente Idem', '3005557777', null, '${idem}');`,
  );
  sql(
    `select public.book_public_appointment('${HOST}', '${servicio}', '${barbero}',
       ('${primerSlot}'::timestamptz + interval '1 hour'), 'Cliente Idem', '3005557777', null, '${idem}');`,
  );
  check(
    'repetir la misma petición no duplica la cita (idempotencia)',
    sql(`select count(*) from public.appointments where barberia_id = '${barberiaId}'`),
    2,
  );

  // --- Administración -------------------------------------------------------
  section('5. Agenda y cobro en el panel');
  const citaId = sql(
    `select id from public.appointments where barberia_id = '${barberiaId}' order by starts_at limit 1`,
  );
  check(
    'la cita aparece en la agenda del dueño',
    asUser(
      OWNER,
      `select count(*) from public.get_agenda_for_date('${barberiaId}', '${proximoLunes}')`,
    ),
    2,
  );
  asUser(OWNER, `select public.transition_appointment('${citaId}', 'confirmed', null);`);
  asUser(OWNER, `select public.transition_appointment('${citaId}', 'attended', null);`);
  check(
    'la cita se puede marcar como atendida',
    sql(`select status from public.appointments where id = '${citaId}'`),
    'attended',
  );

  const venta = asUser(
    OWNER,
    `select public.create_sale(
       p_barberia_id => '${barberiaId}',
       p_idempotency_key => gen_random_uuid(),
       p_payment_method_id => (select id from public.payment_methods
         where barberia_id = '${barberiaId}' and code = 'efectivo'),
       p_items => '[]'::jsonb,
       p_appointment_id => '${citaId}'
     ) ->> 'sale_number';`,
  );
  check('el cobro genera la venta', venta.startsWith('VTA-'), true);
  check(
    'el total lo recalcula PostgreSQL, no el navegador',
    sql(`select total_amount from public.sales where barberia_id = '${barberiaId}'`),
    '35000.00',
  );

  // --- Reportes -------------------------------------------------------------
  section('6. Dashboard y reportes');
  check(
    'el dashboard refleja la venta',
    asUser(OWNER, `select public.get_dashboard_metrics('${barberiaId}') ->> 'sales_total'`),
    '35000.00',
  );
  check(
    'el historial de ventas la lista',
    asUser(
      OWNER,
      `select public.get_sales_history('${barberiaId}', current_date - 1, current_date + 1,
         null, null, null, null, 1, 20) ->> 'total'`,
    ),
    1,
  );

  // --- Aislamiento ----------------------------------------------------------
  section('7. Aislamiento frente a las demás barberías');
  check(
    'sólo ve las barberías donde tiene acceso',
    asUser(
      OWNER,
      `select count(*) from public.barberias b
       where not exists (
         select 1 from public.barberia_memberships m
         where m.barberia_id = b.id and m.profile_id = '${OWNER}' and m.is_active)`,
    ),
    0,
  );
  check(
    'no alcanza la barbería El Patrón',
    asUser(OWNER, `select count(*) from public.barberias where slug = 'el-patron-demo'`),
    0,
  );
  check(
    'no ve clientes de otras barberías',
    asUser(OWNER, `select count(*) from public.customers where barberia_id <> '${barberiaId}'`),
    0,
  );
  check(
    'no ve ventas de otras barberías',
    asUser(OWNER, `select count(*) from public.sales where barberia_id <> '${barberiaId}'`),
    0,
  );
  const otra = sql(`select id from public.barberias where slug = 'el-patron-demo'`);
  const cruzado = asUser(
    OWNER,
    `create or replace function pg_temp.intenta_dashboard() returns text
     language plpgsql as $fn$
     begin
       perform public.get_dashboard_metrics('${otra}');
       return 'PERMITIDO';
     exception when others then return 'RECHAZADO';
     end $fn$;
     select pg_temp.intenta_dashboard();`,
  );
  check('no puede consultar el dashboard de otra barbería', cruzado, 'RECHAZADO');
} finally {
  limpiarEscenario(SLUG);
}

console.log(`\nCiclo de vida: ${passed} comprobaciones correctas, ${failed} fallidas.`);
if (failed > 0) process.exitCode = 1;
