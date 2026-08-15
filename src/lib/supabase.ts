import { createClient } from '@supabase/supabase-js';

const configuredUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const configuredKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();

export const isSupabaseConfigured = Boolean(configuredUrl && configuredKey);
export const supabase = createClient(
  configuredUrl || 'http://127.0.0.1:54321',
  configuredKey || 'missing-local-publishable-key',
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  },
);

/**
 * Host con el que se resuelve la barbería.
 *
 * `VITE_DEV_HOSTNAME` sólo se honra en desarrollo. Si se respetara también en
 * producción, esa variable filtrada al build serviría la misma barbería en todos
 * los dominios y rompería el aislamiento entre tenants.
 */
export function tenantHostname(): string {
  const override = import.meta.env.DEV
    ? import.meta.env.VITE_DEV_HOSTNAME?.trim().toLowerCase()
    : '';
  return override || window.location.hostname.toLowerCase();
}
