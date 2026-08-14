import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const supabaseCli = fileURLToPath(
  new URL('../node_modules/supabase/dist/supabase.js', import.meta.url),
);
const status = spawnSync(process.execPath, [supabaseCli, 'status', '--output', 'env'], {
  encoding: 'utf8',
});

if (status.status !== 0) {
  console.error('Supabase local no está activo. Ejecuta npm run supabase:start.');
  process.exit(status.status || 1);
}

const values = Object.fromEntries(
  status.stdout
    .split(/\r?\n/)
    .map((line) => line.match(/^([A-Z_]+)="(.*)"$/))
    .filter(Boolean)
    .map((match) => [match[1], match[2]]),
);
const publishableKey = values.PUBLISHABLE_KEY || values.ANON_KEY;

if (!values.API_URL || !publishableKey) {
  console.error('Supabase CLI no devolvió la URL y la llave pública locales.');
  process.exit(1);
}

process.env.VITE_SUPABASE_URL = values.API_URL;
process.env.VITE_SUPABASE_PUBLISHABLE_KEY = publishableKey;
process.env.VITE_DEV_HOSTNAME = process.env.VITE_DEV_HOSTNAME || 'demo.localhost';

const server = await createServer();
await server.listen();
server.printUrls();
