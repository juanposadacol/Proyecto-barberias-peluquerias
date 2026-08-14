/**
 * Ejecuta migraciones y pruebas pgTAP contra un PostgreSQL local, sin Docker ni
 * Supabase CLI. Es un respaldo para entornos donde `supabase start` no puede
 * ejecutarse; la validación oficial sigue siendo `npm run db:test`.
 *
 * Requisitos: postgresql-16, postgresql-16-pgtap y un servidor accesible.
 * Variables: PGHOST, PGPORT, PGUSER (por defecto /tmp, 55432, postgres).
 */
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const database = process.env.PGDATABASE_TEST || 'barberias_local_test';
const env = {
  ...process.env,
  PGHOST: process.env.PGHOST || '/tmp',
  PGPORT: process.env.PGPORT || '55432',
  PGUSER: process.env.PGUSER || 'postgres',
  PGOPTIONS: '--search_path=public,extensions',
};

function psql(args, { database: db = database, input } = {}) {
  const result = spawnSync('psql', ['-X', '-q', '-A', '-t', '-d', db, ...args], {
    encoding: 'utf8',
    env,
    input,
  });
  if (result.error) throw result.error;
  return result;
}

function run(args, options) {
  const result = psql(args, options);
  if (result.status !== 0) {
    throw new Error(`psql falló:\n${result.stderr || result.stdout}`);
  }
  return result.stdout;
}

run(['-v', 'ON_ERROR_STOP=1', '-c', `drop database if exists ${database}`], {
  database: 'postgres',
});
run(['-v', 'ON_ERROR_STOP=1', '-c', `create database ${database}`], { database: 'postgres' });
run(['-v', 'ON_ERROR_STOP=1', '-f', `${root}scripts/local-pg-harness.sql`]);

const migrations = readdirSync(`${root}supabase/migrations`)
  .filter((file) => file.endsWith('.sql'))
  .sort();
for (const migration of migrations) {
  run(['-v', 'ON_ERROR_STOP=1', '-f', `${root}supabase/migrations/${migration}`]);
}
console.log(`Migraciones aplicadas: ${migrations.length}`);

const tests = readdirSync(`${root}supabase/tests`)
  .filter((file) => file.endsWith('.sql'))
  .sort();

let passed = 0;
let failed = 0;
for (const test of tests) {
  const output = psql(['-f', `${root}supabase/tests/${test}`]).stdout;
  const lines = output.split('\n');
  const ok = lines.filter((line) => line.startsWith('ok ')).length;
  const notOk = lines.filter((line) => line.startsWith('not ok')).length;
  passed += ok;
  failed += notOk;
  console.log(`${test}: ${ok} aprobadas, ${notOk} fallidas`);
  if (notOk > 0) {
    console.log(lines.filter((line) => line.startsWith('not ok')).join('\n'));
  }
}

run(['-v', 'ON_ERROR_STOP=1', '-f', `${root}supabase/seed.sql`]);
console.log('Seed local aplicado sin errores.');

console.log(`\npgTAP local: ${passed} aprobadas, ${failed} fallidas.`);
if (failed > 0) process.exitCode = 1;
