import { useQuery } from '@tanstack/react-query';
import { Suspense, useMemo, type CSSProperties } from 'react';
import { StatePanel } from '../../components/StatePanel';
import { isSupabaseConfigured, tenantHostname } from '../../lib/supabase';
import { resolveTenant } from './api';
import { buildSeoDocument, useDocumentSeo } from './seo';
import { buildSiteModel } from './siteModel';
import { TemplateOutlet } from './templates/TemplateOutlet';
import { themeStyle } from './theme';

/**
 * Cargador único del sitio público.
 *
 * Resuelve el tenant por host, construye el modelo de vista, los tokens de color
 * y el SEO, y sólo entonces delega el renderizado en el template configurado.
 * Los templates no consultan Supabase ni deciden reglas de negocio.
 */
export function PublicSitePage() {
  const hostname = tenantHostname();
  const tenantQuery = useQuery({
    queryKey: ['public-tenant', hostname],
    queryFn: () => resolveTenant(hostname),
    enabled: isSupabaseConfigured,
  });

  const tenant = tenantQuery.data ?? null;
  const model = useMemo(() => (tenant ? buildSiteModel(tenant) : null), [tenant]);
  const seo = useMemo(
    () =>
      model && tenant
        ? buildSeoDocument(model, tenant, typeof window === 'undefined' ? null : window.origin)
        : null,
    [model, tenant],
  );

  useDocumentSeo(seo);

  if (!isSupabaseConfigured) {
    return (
      <StatePanel title="Conecta Supabase">
        <p>
          Define <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>, o usa{' '}
          <code>npm run dev:local</code>.
        </p>
      </StatePanel>
    );
  }
  if (tenantQuery.isLoading) {
    return <StatePanel title="Preparando la barbería…">Un momento.</StatePanel>;
  }
  if (tenantQuery.isError) {
    return (
      <StatePanel title="No pudimos cargar la barbería" tone="error">
        <p>Revisa tu conexión e inténtalo de nuevo.</p>
        <button className="button" type="button" onClick={() => void tenantQuery.refetch()}>
          Reintentar
        </button>
      </StatePanel>
    );
  }
  if (!tenant || !model) {
    return (
      <StatePanel title="Barbería no publicada">
        <p>No existe un sitio activo para {hostname}.</p>
      </StatePanel>
    );
  }

  const style = themeStyle({
    primaryColor: tenant.branding.primary_color,
    accentColor: tenant.branding.accent_color,
    preset: tenant.branding.color_preset,
  }) as CSSProperties;

  return (
    <div data-template={model.templateCode} style={style}>
      <Suspense fallback={<StatePanel title="Cargando el sitio…">Un momento.</StatePanel>}>
        <TemplateOutlet
          code={model.templateCode}
          model={model}
          tenant={tenant}
          hostname={hostname}
        />
      </Suspense>
    </div>
  );
}
