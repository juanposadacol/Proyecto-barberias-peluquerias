import { afterEach, describe, expect, it, vi } from 'vitest';
import { tenantHostname } from './supabase';

function setHostname(value: string) {
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { ...window.location, hostname: value },
  });
}

describe('resolución del host del tenant', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('usa el host real del navegador', () => {
    vi.stubEnv('VITE_DEV_HOSTNAME', '');
    setHostname('Mi-Barberia.CO');

    expect(tenantHostname()).toBe('mi-barberia.co');
  });

  it('permite forzar el host sólo en desarrollo', () => {
    vi.stubEnv('DEV', true);
    vi.stubEnv('VITE_DEV_HOSTNAME', 'demo.localhost');
    setHostname('otra-barberia.test');

    expect(tenantHostname()).toBe('demo.localhost');
  });

  it('ignora el host forzado en producción, para no servir un tenant en todos los dominios', () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_DEV_HOSTNAME', 'demo.localhost');
    setHostname('barberia-real.com');

    expect(tenantHostname()).toBe('barberia-real.com');
  });
});
