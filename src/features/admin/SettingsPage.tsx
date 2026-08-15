import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, ExternalLink, Globe, ImageOff, Trash2 } from 'lucide-react';
import { useState, type FormEvent, type ReactNode } from 'react';
import { toast } from 'sonner';
import type { TemplateCode, TenantMedia } from '../../types/domain';
import { COLOR_PRESETS, contrastRatio, resolveThemeColors } from '../tenant/theme';
import { TEMPLATE_LABELS } from '../tenant/templates/registry';
import { ConfirmButton } from '../../components/ConfirmButton';
import { domainStatusText, mediaKindText } from '../../lib/labels';
import { useAdminContext } from './adminContext';
import { PageHeader } from './PageHeader';
import { publicationSummary } from './onboarding';
import {
  addDomain,
  addMedia,
  loadMedia,
  loadOnboardingState,
  loadTenantSettings,
  removeMedia,
  setPublication,
  setTemplate,
  updateTenantSettings,
  type TenantSettingsRow,
} from './settingsApi';

type TabKey = 'marca' | 'contenido' | 'contacto' | 'galeria' | 'agenda' | 'publicacion';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'marca', label: 'Marca y diseño' },
  { key: 'contenido', label: 'Textos y SEO' },
  { key: 'contacto', label: 'Contacto y redes' },
  { key: 'galeria', label: 'Fotografías' },
  { key: 'agenda', label: 'Reglas de agenda' },
  { key: 'publicacion', label: 'Dominios y publicación' },
];

function textOrNull(form: FormData, key: string): string | null {
  const value = form.get(key);
  const trimmed = typeof value === 'string' ? value.trim() : '';
  return trimmed ? trimmed : null;
}

function numberOrNull(form: FormData, key: string): number | null {
  const value = textOrNull(form, key);
  if (value === null) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function Field({
  label,
  hint,
  wide,
  children,
}: {
  label: string;
  hint?: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <label className={wide ? 'admin-field admin-field--wide' : 'admin-field'}>
      <span className="admin-field__label">{label}</span>
      {children}
      {hint && <small className="admin-field__hint">{hint}</small>}
    </label>
  );
}

export function SettingsPage() {
  const { membership, canManage } = useAdminContext();
  const barberiaId = membership.barberia_id;
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<TabKey>('marca');

  const settingsKey = ['tenant-settings', barberiaId];
  const mediaKey = ['tenant-media', barberiaId];
  const onboardingKey = ['tenant-onboarding', barberiaId];

  const settingsQuery = useQuery({
    queryKey: settingsKey,
    queryFn: () => loadTenantSettings(barberiaId),
  });
  const mediaQuery = useQuery({ queryKey: mediaKey, queryFn: () => loadMedia(barberiaId) });
  const onboardingQuery = useQuery({
    queryKey: onboardingKey,
    queryFn: () => loadOnboardingState(barberiaId),
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: settingsKey });
    void queryClient.invalidateQueries({ queryKey: onboardingKey });
  };

  const save = useMutation({
    mutationFn: (values: Partial<TenantSettingsRow>) => updateTenantSettings(barberiaId, values),
    onSuccess: () => {
      toast.success('Configuración guardada');
      invalidateAll();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const changeTemplate = useMutation({
    mutationFn: (code: TemplateCode) => setTemplate(barberiaId, code),
    onSuccess: (result) => {
      toast.success(`Diseño cambiado a ${TEMPLATE_LABELS[result.template as TemplateCode].name}`);
      invalidateAll();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const publish = useMutation({
    mutationFn: (isPublished: boolean) => setPublication(barberiaId, isPublished),
    onSuccess: (state) => {
      toast.success(state.is_published ? 'Sitio publicado' : 'Sitio despublicado');
      invalidateAll();
    },
    onError: (error: Error) =>
      toast.error(
        error.message.includes('ONBOARDING_INCOMPLETE')
          ? 'Aún faltan pasos obligatorios para publicar.'
          : error.message,
      ),
  });

  const createMedia = useMutation({
    mutationFn: (form: FormData) =>
      addMedia({
        barberiaId,
        kind: String(form.get('kind') || 'gallery') as TenantMedia['kind'],
        publicUrl: String(form.get('public_url')).trim(),
        altText: textOrNull(form, 'alt_text'),
        sortOrder: Number(form.get('sort_order') || 0),
      }),
    onSuccess: () => {
      toast.success('Fotografía agregada');
      void queryClient.invalidateQueries({ queryKey: mediaKey });
      void queryClient.invalidateQueries({ queryKey: onboardingKey });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const deleteMedia = useMutation({
    mutationFn: (mediaId: string) => removeMedia(barberiaId, mediaId),
    onSuccess: () => {
      toast.success('Fotografía eliminada');
      void queryClient.invalidateQueries({ queryKey: mediaKey });
      void queryClient.invalidateQueries({ queryKey: onboardingKey });
    },
    onError: (error: Error) => toast.error(error.message),
  });

  const createDomain = useMutation({
    mutationFn: (form: FormData) =>
      addDomain({
        barberiaId,
        hostname: String(form.get('hostname')),
        kind: String(form.get('kind') || 'subdomain') as 'subdomain' | 'custom',
      }),
    onSuccess: () => {
      toast.success('Dominio registrado. Queda pendiente de verificación.');
      invalidateAll();
    },
    onError: (error: Error) => toast.error(error.message),
  });

  if (settingsQuery.isLoading) {
    return (
      <main className="admin-page">
        <PageHeader eyebrow="Marca" title="Configuración" description="Cargando…" />
        <div className="admin-card admin-skeleton" aria-hidden="true" />
      </main>
    );
  }
  if (settingsQuery.isError || !settingsQuery.data) {
    return (
      <main className="admin-page">
        <PageHeader
          eyebrow="Marca"
          title="Configuración"
          description="No fue posible cargar la configuración."
        />
        <div className="admin-card admin-empty">
          <h2>Algo salió mal</h2>
          <button
            className="button button--primary"
            type="button"
            onClick={() => void settingsQuery.refetch()}
          >
            Reintentar
          </button>
        </div>
      </main>
    );
  }

  const { settings, templates, domains } = settingsQuery.data;
  const currentTemplate = templates.find((item) => item.id === settings.template_id);
  const onboarding = onboardingQuery.data;
  const resolved = resolveThemeColors({
    primaryColor: settings.primary_color,
    accentColor: settings.accent_color,
    preset: settings.color_preset,
  });
  const accentContrast = contrastRatio(resolved.accent, resolved.primary);

  const submit = (
    event: FormEvent<HTMLFormElement>,
    build: (form: FormData) => Partial<TenantSettingsRow>,
  ) => {
    event.preventDefault();
    save.mutate(build(new FormData(event.currentTarget)));
  };

  return (
    <main className="admin-page">
      <PageHeader
        eyebrow="Sitio público"
        title="Configuración"
        description="Identidad, textos, contacto, fotografías, diseño y publicación de esta barbería."
      />

      {onboarding && !onboarding.is_published && (
        <div className="admin-banner" role="status">
          <span>{publicationSummary(onboarding)}</span>
          <button
            className="button button--small"
            type="button"
            onClick={() => setTab('publicacion')}
          >
            Ver lista de verificación
          </button>
        </div>
      )}

      <nav className="admin-tabs" aria-label="Secciones de configuración">
        {TABS.map((item) => (
          <button
            key={item.key}
            type="button"
            className={tab === item.key ? 'admin-tab admin-tab--active' : 'admin-tab'}
            aria-current={tab === item.key ? 'page' : undefined}
            onClick={() => setTab(item.key)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      {tab === 'marca' && (
        <>
          <form
            className="admin-card admin-form"
            key={`marca-${settings.tagline}-${settings.color_preset}`}
            onSubmit={(event) =>
              submit(event, (form) => ({
                tagline: textOrNull(form, 'tagline'),
                description: textOrNull(form, 'description'),
                logo_url: textOrNull(form, 'logo_url'),
                hero_image_url: textOrNull(form, 'hero_image_url'),
                color_preset: (form.get('color_preset') ||
                  'custom') as TenantSettingsRow['color_preset'],
                primary_color: String(form.get('primary_color')),
                accent_color: String(form.get('accent_color')),
              }))
            }
          >
            <h2 className="admin-form__title">Identidad</h2>
            <Field label="Frase principal" wide hint="Aparece bajo el nombre en el sitio público.">
              <input name="tagline" defaultValue={settings.tagline ?? ''} disabled={!canManage} />
            </Field>
            <Field label="Descripción del negocio" wide>
              <textarea
                name="description"
                rows={4}
                defaultValue={settings.description ?? ''}
                disabled={!canManage}
              />
            </Field>
            <Field label="URL del logo" hint="Imagen cuadrada, fondo transparente si es posible.">
              <input
                name="logo_url"
                type="url"
                placeholder="https://…"
                defaultValue={settings.logo_url ?? ''}
                disabled={!canManage}
              />
            </Field>
            <Field label="URL de la imagen principal" hint="Portada del hero en los tres diseños.">
              <input
                name="hero_image_url"
                type="url"
                placeholder="https://…"
                defaultValue={settings.hero_image_url ?? ''}
                disabled={!canManage}
              />
            </Field>

            <h2 className="admin-form__title">Colores</h2>
            <Field
              label="Paleta"
              hint="Las paletas garantizan contraste. «Personalizada» usa tus colores."
            >
              <select
                name="color_preset"
                defaultValue={settings.color_preset}
                disabled={!canManage}
              >
                <option value="custom">Personalizada</option>
                {COLOR_PRESETS.map((preset) => (
                  <option key={preset.code} value={preset.code}>
                    {preset.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Color principal">
              <input
                name="primary_color"
                type="color"
                defaultValue={settings.primary_color}
                disabled={!canManage}
              />
            </Field>
            <Field label="Color de acento">
              <input
                name="accent_color"
                type="color"
                defaultValue={settings.accent_color}
                disabled={!canManage}
              />
            </Field>
            <p className="admin-note admin-field--wide">
              Contraste actual entre acento y color principal: {accentContrast.toFixed(2)}:1.{' '}
              {accentContrast >= 4.5
                ? 'Cumple el mínimo accesible.'
                : 'Por debajo de 4.5:1 — el sitio ajustará automáticamente el acento para mantener la legibilidad.'}
            </p>
            {canManage && (
              <button className="button button--primary" disabled={save.isPending} type="submit">
                {save.isPending ? 'Guardando…' : 'Guardar identidad'}
              </button>
            )}
          </form>

          <section className="admin-card">
            <h2 className="admin-form__title">Diseño del sitio</h2>
            <p className="admin-note">
              Los tres diseños usan los mismos servicios, barberos, agenda, clientes y ventas.
              Cambiar de diseño no modifica ningún dato.
            </p>
            <div className="template-picker">
              {templates.map((template) => {
                const meta = TEMPLATE_LABELS[template.code];
                const active = template.id === settings.template_id;
                return (
                  <button
                    key={template.id}
                    type="button"
                    className={
                      active ? 'template-option template-option--active' : 'template-option'
                    }
                    aria-pressed={active}
                    disabled={!canManage || changeTemplate.isPending}
                    onClick={() => changeTemplate.mutate(template.code)}
                  >
                    <span
                      className={`template-preview template-preview--${template.code}`}
                      aria-hidden="true"
                    >
                      <i />
                      <i />
                      <i />
                    </span>
                    <strong>{meta?.name ?? template.name}</strong>
                    <small>{meta?.description ?? template.description}</small>
                    {active && (
                      <span className="template-option__badge">
                        <CheckCircle2 size={15} aria-hidden="true" /> En uso
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            <p className="admin-note">
              Diseño actual: <strong>{currentTemplate?.name ?? '—'}</strong>
            </p>
          </section>
        </>
      )}

      {tab === 'contenido' && (
        <form
          className="admin-card admin-form"
          key={`contenido-${settings.hero_title}-${settings.seo_title}`}
          onSubmit={(event) =>
            submit(event, (form) => ({
              hero_title: textOrNull(form, 'hero_title'),
              hero_subtitle: textOrNull(form, 'hero_subtitle'),
              hero_cta_label: textOrNull(form, 'hero_cta_label'),
              hero_secondary_image_url: textOrNull(form, 'hero_secondary_image_url'),
              about_title: textOrNull(form, 'about_title'),
              about_body: textOrNull(form, 'about_body'),
              services_title: textOrNull(form, 'services_title'),
              services_subtitle: textOrNull(form, 'services_subtitle'),
              team_title: textOrNull(form, 'team_title'),
              team_subtitle: textOrNull(form, 'team_subtitle'),
              booking_title: textOrNull(form, 'booking_title'),
              booking_subtitle: textOrNull(form, 'booking_subtitle'),
              seo_title: textOrNull(form, 'seo_title'),
              seo_description: textOrNull(form, 'seo_description'),
              og_image_url: textOrNull(form, 'og_image_url'),
              favicon_url: textOrNull(form, 'favicon_url'),
            }))
          }
        >
          <h2 className="admin-form__title">Portada</h2>
          <p className="admin-note admin-field--wide">
            Si dejas un campo vacío, el sitio usa un texto derivado del nombre y la descripción de
            tu barbería.
          </p>
          <Field label="Título de portada" wide>
            <input
              name="hero_title"
              defaultValue={settings.hero_title ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Subtítulo de portada" wide>
            <textarea
              name="hero_subtitle"
              rows={3}
              defaultValue={settings.hero_subtitle ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Texto del botón principal" hint="Por defecto: «Reservar cita».">
            <input
              name="hero_cta_label"
              defaultValue={settings.hero_cta_label ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Imagen alternativa de portada">
            <input
              name="hero_secondary_image_url"
              type="url"
              placeholder="https://…"
              defaultValue={settings.hero_secondary_image_url ?? ''}
              disabled={!canManage}
            />
          </Field>

          <h2 className="admin-form__title">Secciones</h2>
          <Field label="Título «sobre nosotros»">
            <input
              name="about_title"
              defaultValue={settings.about_title ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Texto «sobre nosotros»" wide>
            <textarea
              name="about_body"
              rows={4}
              defaultValue={settings.about_body ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Título de servicios">
            <input
              name="services_title"
              defaultValue={settings.services_title ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Subtítulo de servicios">
            <input
              name="services_subtitle"
              defaultValue={settings.services_subtitle ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Título del equipo">
            <input
              name="team_title"
              defaultValue={settings.team_title ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Subtítulo del equipo">
            <input
              name="team_subtitle"
              defaultValue={settings.team_subtitle ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Título de la agenda">
            <input
              name="booking_title"
              defaultValue={settings.booking_title ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Subtítulo de la agenda">
            <input
              name="booking_subtitle"
              defaultValue={settings.booking_subtitle ?? ''}
              disabled={!canManage}
            />
          </Field>

          <h2 className="admin-form__title">Buscadores y redes</h2>
          <Field label="Título SEO" hint="Máximo 70 caracteres. Se muestra en Google.">
            <input
              name="seo_title"
              maxLength={70}
              defaultValue={settings.seo_title ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Descripción SEO" wide hint="Máximo 200 caracteres.">
            <textarea
              name="seo_description"
              rows={3}
              maxLength={200}
              defaultValue={settings.seo_description ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Imagen para compartir (Open Graph)">
            <input
              name="og_image_url"
              type="url"
              placeholder="https://…"
              defaultValue={settings.og_image_url ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Favicon">
            <input
              name="favicon_url"
              type="url"
              placeholder="https://…"
              defaultValue={settings.favicon_url ?? ''}
              disabled={!canManage}
            />
          </Field>
          {canManage && (
            <button className="button button--primary" disabled={save.isPending} type="submit">
              {save.isPending ? 'Guardando…' : 'Guardar textos'}
            </button>
          )}
        </form>
      )}

      {tab === 'contacto' && (
        <form
          className="admin-card admin-form"
          key={`contacto-${settings.contact_phone}-${settings.address}`}
          onSubmit={(event) =>
            submit(event, (form) => ({
              contact_phone: textOrNull(form, 'contact_phone'),
              whatsapp_phone: textOrNull(form, 'whatsapp_phone'),
              email: textOrNull(form, 'email'),
              address: textOrNull(form, 'address'),
              city: textOrNull(form, 'city'),
              department: textOrNull(form, 'department'),
              latitude: numberOrNull(form, 'latitude'),
              longitude: numberOrNull(form, 'longitude'),
              google_maps_url: textOrNull(form, 'google_maps_url'),
              instagram_url: textOrNull(form, 'instagram_url'),
              facebook_url: textOrNull(form, 'facebook_url'),
              tiktok_url: textOrNull(form, 'tiktok_url'),
              youtube_url: textOrNull(form, 'youtube_url'),
              website_url: textOrNull(form, 'website_url'),
            }))
          }
        >
          <h2 className="admin-form__title">Contacto</h2>
          <Field label="Teléfono">
            <input
              name="contact_phone"
              inputMode="tel"
              defaultValue={settings.contact_phone ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="WhatsApp" hint="Con indicativo del país, por ejemplo +57 300 000 0000.">
            <input
              name="whatsapp_phone"
              inputMode="tel"
              defaultValue={settings.whatsapp_phone ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Correo">
            <input
              name="email"
              type="email"
              defaultValue={settings.email ?? ''}
              disabled={!canManage}
            />
          </Field>

          <h2 className="admin-form__title">Ubicación</h2>
          <Field label="Dirección" wide>
            <input name="address" defaultValue={settings.address ?? ''} disabled={!canManage} />
          </Field>
          <Field label="Ciudad">
            <input name="city" defaultValue={settings.city ?? ''} disabled={!canManage} />
          </Field>
          <Field label="Departamento">
            <input
              name="department"
              defaultValue={settings.department ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Latitud">
            <input
              name="latitude"
              type="number"
              step="0.0000001"
              min="-90"
              max="90"
              defaultValue={settings.latitude ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Longitud">
            <input
              name="longitude"
              type="number"
              step="0.0000001"
              min="-180"
              max="180"
              defaultValue={settings.longitude ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Enlace de Google Maps" wide>
            <input
              name="google_maps_url"
              type="url"
              placeholder="https://…"
              defaultValue={settings.google_maps_url ?? ''}
              disabled={!canManage}
            />
          </Field>

          <h2 className="admin-form__title">Redes sociales</h2>
          <Field label="Instagram">
            <input
              name="instagram_url"
              type="url"
              defaultValue={settings.instagram_url ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Facebook">
            <input
              name="facebook_url"
              type="url"
              defaultValue={settings.facebook_url ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="TikTok">
            <input
              name="tiktok_url"
              type="url"
              defaultValue={settings.tiktok_url ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="YouTube">
            <input
              name="youtube_url"
              type="url"
              defaultValue={settings.youtube_url ?? ''}
              disabled={!canManage}
            />
          </Field>
          <Field label="Sitio web">
            <input
              name="website_url"
              type="url"
              defaultValue={settings.website_url ?? ''}
              disabled={!canManage}
            />
          </Field>
          {canManage && (
            <button className="button button--primary" disabled={save.isPending} type="submit">
              {save.isPending ? 'Guardando…' : 'Guardar contacto'}
            </button>
          )}
        </form>
      )}

      {tab === 'galeria' && (
        <>
          {canManage && (
            <form
              className="admin-card inline-create"
              onSubmit={(event) => {
                event.preventDefault();
                createMedia.mutate(new FormData(event.currentTarget));
                event.currentTarget.reset();
              }}
            >
              <select name="kind" aria-label="Tipo de imagen" defaultValue="gallery">
                <option value="gallery">Galería</option>
                <option value="hero">Portada</option>
                <option value="logo">Logo</option>
                <option value="barber">Barbero</option>
              </select>
              <input
                name="public_url"
                type="url"
                placeholder="https://… URL pública de la imagen"
                required
              />
              <input name="alt_text" placeholder="Texto alternativo (accesibilidad)" />
              <input name="sort_order" type="number" min="0" defaultValue={0} aria-label="Orden" />
              <button
                className="button button--primary"
                disabled={createMedia.isPending}
                type="submit"
              >
                Agregar
              </button>
            </form>
          )}
          {mediaQuery.data?.length ? (
            <ul className="media-grid">
              {mediaQuery.data.map((item) => (
                <li key={item.id} className="admin-card media-card">
                  <img src={item.public_url} alt={item.alt_text ?? ''} loading="lazy" />
                  <div>
                    <strong>{mediaKindText(item.kind)}</strong>
                    <small>{item.alt_text || 'Sin texto alternativo'}</small>
                  </div>
                  {canManage && (
                    <ConfirmButton
                      onConfirm={() => deleteMedia.mutate(item.id)}
                      disabled={deleteMedia.isPending}
                      confirmLabel="¿Eliminar esta fotografía?"
                    >
                      <Trash2 size={15} aria-hidden="true" /> Quitar
                    </ConfirmButton>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <div className="admin-card admin-empty">
              <ImageOff aria-hidden="true" />
              <h2>Sin fotografías</h2>
              <p>
                Agrega URLs públicas de tus mejores trabajos. La galería aparece en los tres
                diseños.
              </p>
            </div>
          )}
        </>
      )}

      {tab === 'agenda' && (
        <form
          className="admin-card admin-form"
          key={`agenda-${settings.slot_interval_minutes}`}
          onSubmit={(event) =>
            submit(event, (form) => ({
              slot_interval_minutes: Number(form.get('slot_interval_minutes')),
              booking_horizon_days: Number(form.get('booking_horizon_days')),
              minimum_notice_minutes: Number(form.get('minimum_notice_minutes')),
            }))
          }
        >
          <h2 className="admin-form__title">Reglas de reserva pública</h2>
          <p className="admin-note admin-field--wide">
            Estas reglas se aplican en PostgreSQL al calcular la disponibilidad; los diseños no
            pueden alterarlas.
          </p>
          <Field label="Intervalo entre turnos (minutos)">
            <select
              name="slot_interval_minutes"
              defaultValue={settings.slot_interval_minutes}
              disabled={!canManage}
            >
              {[5, 10, 15, 20, 30, 60].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Días de anticipación permitidos" hint="Entre 1 y 365.">
            <input
              name="booking_horizon_days"
              type="number"
              min={1}
              max={365}
              defaultValue={settings.booking_horizon_days}
              disabled={!canManage}
            />
          </Field>
          <Field label="Aviso mínimo antes de la cita (minutos)">
            <input
              name="minimum_notice_minutes"
              type="number"
              min={0}
              max={43200}
              defaultValue={settings.minimum_notice_minutes}
              disabled={!canManage}
            />
          </Field>
          {canManage && (
            <button className="button button--primary" disabled={save.isPending} type="submit">
              {save.isPending ? 'Guardando…' : 'Guardar reglas'}
            </button>
          )}
        </form>
      )}

      {tab === 'publicacion' && (
        <>
          <section className="admin-card">
            <h2 className="admin-form__title">Lista de verificación</h2>
            {onboarding ? (
              <>
                <p className="admin-note">{publicationSummary(onboarding)}</p>
                <ul className="checklist">
                  {onboarding.steps.map((step) => (
                    <li key={step.key} className={step.done ? 'checklist__item--done' : undefined}>
                      <span className="checklist__mark" aria-hidden="true">
                        {step.done ? '✓' : '•'}
                      </span>
                      <span>
                        {step.label}
                        {!step.required && <em> (opcional)</em>}
                      </span>
                    </li>
                  ))}
                </ul>
                {canManage && (
                  <div className="admin-actions">
                    <button
                      className="button button--primary"
                      type="button"
                      disabled={
                        publish.isPending ||
                        (!onboarding.ready_to_publish && !onboarding.is_published)
                      }
                      onClick={() => publish.mutate(!onboarding.is_published)}
                    >
                      {onboarding.is_published ? 'Despublicar sitio' : 'Publicar sitio'}
                    </button>
                    <a className="button button--small" href="/" target="_blank" rel="noreferrer">
                      <ExternalLink size={15} aria-hidden="true" /> Ver sitio
                    </a>
                  </div>
                )}
              </>
            ) : (
              <p className="admin-note">Cargando el estado de publicación…</p>
            )}
          </section>

          <section className="admin-card">
            <h2 className="admin-form__title">Dominios</h2>
            <p className="admin-note">
              El sitio se resuelve por host. Un subdominio queda listo al activarse; un dominio
              propio requiere apuntar el DNS antes de verificarlo.
            </p>
            <ul className="domain-list">
              {domains.map((domain) => (
                <li key={domain.id}>
                  <Globe size={16} aria-hidden="true" />
                  <code>{domain.hostname}</code>
                  <span className={`badge badge--${domain.status}`}>
                    {domainStatusText(domain.status)}
                  </span>
                  <small>{domain.kind === 'custom' ? 'Dominio propio' : 'Subdominio'}</small>
                  {domain.is_primary && <small className="badge badge--active">Principal</small>}
                </li>
              ))}
              {!domains.length && <li>Sin dominios registrados.</li>}
            </ul>
            {canManage && (
              <form
                className="inline-create"
                onSubmit={(event) => {
                  event.preventDefault();
                  createDomain.mutate(new FormData(event.currentTarget));
                  event.currentTarget.reset();
                }}
              >
                <input
                  name="hostname"
                  placeholder="mibarberia.midominio.com"
                  pattern="[a-z0-9.-]+"
                  required
                />
                <select name="kind" aria-label="Tipo de dominio" defaultValue="subdomain">
                  <option value="subdomain">Subdominio</option>
                  <option value="custom">Dominio propio</option>
                </select>
                <button className="button" disabled={createDomain.isPending} type="submit">
                  Registrar
                </button>
              </form>
            )}
          </section>
        </>
      )}
    </main>
  );
}
