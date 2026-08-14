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

export function tenantHostname(): string {
  return (
    import.meta.env.VITE_DEV_HOSTNAME?.trim().toLowerCase() ||
    window.location.hostname.toLowerCase()
  );
}
