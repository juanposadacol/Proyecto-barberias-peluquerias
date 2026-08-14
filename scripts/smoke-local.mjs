import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createClient } from '@supabase/supabase-js';

const supabaseCli = fileURLToPath(
  new URL('../node_modules/supabase/dist/supabase.js', import.meta.url),
);
const status = spawnSync(process.execPath, [supabaseCli, 'status', '--output', 'env'], {
  encoding: 'utf8',
});

if (status.status !== 0) throw new Error('Supabase local no está activo');

const values = Object.fromEntries(
  status.stdout
    .split(/\r?\n/)
    .map((line) => line.match(/^([A-Z_]+)="(.*)"$/))
    .filter(Boolean)
    .map((match) => [match[1], match[2]]),
);
const publishableKey = values.PUBLISHABLE_KEY || values.ANON_KEY;
if (!values.API_URL || !publishableKey) throw new Error('Configuración local incompleta');

const publicClient = createClient(values.API_URL, publishableKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { data: tenant, error: tenantError } = await publicClient.rpc('resolve_public_barberia', {
  p_hostname: 'demo.localhost',
});
if (tenantError || tenant?.name !== 'El Patrón Barber Club') {
  throw tenantError || new Error('No se resolvió el tenant demo');
}

const tomorrow = new Date();
tomorrow.setDate(tomorrow.getDate() + 1);
const date = tomorrow.toISOString().slice(0, 10);
const { data: slots, error: slotsError } = await publicClient.rpc('get_available_slots', {
  p_hostname: 'demo.localhost',
  p_service_id: 'c0000000-0000-4000-8000-000000000001',
  p_date: date,
  p_barber_id: null,
});
if (slotsError || !slots?.length) throw slotsError || new Error('No hay slots públicos');

const adminClient = createClient(values.API_URL, publishableKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { error: authError } = await adminClient.auth.signInWithPassword({
  email: 'admin@demo.localhost',
  password: 'LocalDemo!2026',
});
if (authError) throw authError;

const [memberships, services, barbers, products, paymentMethods] = await Promise.all([
  adminClient.from('barberia_memberships').select('barberia_id,role'),
  adminClient.from('services').select('id'),
  adminClient.from('barbers').select('id'),
  adminClient.from('products').select('id'),
  adminClient.from('payment_methods').select('id,code'),
]);
const dataError =
  memberships.error || services.error || barbers.error || products.error || paymentMethods.error;
if (dataError) throw dataError;
if (
  memberships.data.length !== 2 ||
  !memberships.data.some((membership) => membership.role === 'admin_barberia') ||
  services.data.length !== 3 ||
  barbers.data.length !== 2 ||
  products.data.length !== 3 ||
  paymentMethods.data.length !== 6
) {
  throw new Error('RLS no devolvió el alcance esperado para el administrador demo');
}

await adminClient.auth.signOut();
console.log(
  `Smoke local OK: tenant público, ${slots.length} slots, ${services.data.length} servicios, ${barbers.data.length} barberos, ${products.data.length} productos y ${paymentMethods.data.length} métodos de pago aislados.`,
);
