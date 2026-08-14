import type { PublicTenant, TemplateCode } from '../types/domain';

/**
 * Tenant público de prueba. Se construye igual que lo devuelve
 * `resolve_public_barberia` para que las pruebas ejerciten el contrato real.
 */
export function makePublicTenant(overrides: Partial<PublicTenant> = {}): PublicTenant {
  return {
    id: '20000000-0000-4000-8000-000000000001',
    slug: 'barberia-a',
    name: 'Barbería A',
    timezone: 'America/Bogota',
    currency: 'COP',
    template: { id: 'tpl-urban', code: 'urban', name: 'Urban', version: 1 },
    branding: {
      tagline: 'Cortes con carácter',
      description: 'Barbería de barrio con estándar de estudio.',
      logo_url: 'https://cdn.test/logo-a.png',
      hero_image_url: 'https://cdn.test/hero-a.jpg',
      primary_color: '#111827',
      accent_color: '#f59e0b',
      color_preset: 'custom',
    },
    content: {
      hero_title: 'Tu mejor versión empieza aquí',
      hero_subtitle: 'Asesoría, precisión y acabado impecable.',
      hero_cta_label: 'Reservar cita',
      hero_secondary_image_url: null,
      about_title: 'Sobre nosotros',
      about_body: 'Trabajamos con cita previa para que nadie espere de pie.',
      services_title: 'Servicios',
      services_subtitle: 'Precios claros, sin sorpresas.',
      team_title: 'Barberos',
      team_subtitle: 'Elige con quién sentarte.',
      booking_title: 'Reserva tu cita',
      booking_subtitle: 'Disponibilidad real, sin llamadas.',
    },
    seo: {
      title: null,
      description: null,
      og_image_url: null,
      favicon_url: null,
    },
    contact: {
      phone: '+57 300 555 0101',
      whatsapp: '+57 300 555 0101',
      email: 'hola@barberia-a.test',
      address: 'Carrera 7 # 72-41',
      city: 'Bogotá',
      department: 'Cundinamarca',
      latitude: 4.6533,
      longitude: -74.0836,
      google_maps_url: null,
      instagram_url: 'https://instagram.com/barberia-a',
      facebook_url: null,
      tiktok_url: null,
      youtube_url: null,
      website_url: null,
    },
    booking: {
      slot_interval_minutes: 30,
      booking_horizon_days: 60,
      minimum_notice_minutes: 0,
    },
    services: [
      {
        id: 'svc-1',
        slug: 'corte-clasico',
        name: 'Corte clásico',
        description: 'Asesoría, corte y acabado.',
        price: 30000,
        duration_minutes: 30,
      },
      {
        id: 'svc-2',
        slug: 'barba-premium',
        name: 'Barba premium',
        description: 'Perfilado y toalla caliente.',
        price: 25000,
        duration_minutes: 30,
      },
    ],
    barbers: [
      {
        id: 'barber-1',
        name: 'Mateo Ríos',
        photo_url: 'https://cdn.test/mateo.jpg',
        bio: 'Ocho años de experiencia.',
        specialty: 'Degradados y textura',
        service_ids: ['svc-1', 'svc-2'],
      },
    ],
    hours: [
      { weekday: 1, opens_at: '09:00:00', closes_at: '19:00:00' },
      { weekday: 2, opens_at: '09:00:00', closes_at: '19:00:00' },
      { weekday: 3, opens_at: '09:00:00', closes_at: '19:00:00' },
      { weekday: 4, opens_at: '09:00:00', closes_at: '19:00:00' },
      { weekday: 5, opens_at: '09:00:00', closes_at: '19:00:00' },
      { weekday: 6, opens_at: '10:00:00', closes_at: '16:00:00' },
    ],
    media: [
      { kind: 'gallery', url: 'https://cdn.test/g1.jpg', alt: 'Degradado', sort_order: 1 },
      { kind: 'gallery', url: 'https://cdn.test/g2.jpg', alt: null, sort_order: 2 },
      { kind: 'logo', url: 'https://cdn.test/logo-a.png', alt: null, sort_order: 0 },
    ],
    ...overrides,
  };
}

/** Mismo tenant con otro diseño: sirve para probar que cambiar template no altera datos. */
export function withTemplate(tenant: PublicTenant, code: TemplateCode): PublicTenant {
  return {
    ...tenant,
    template: { id: `tpl-${code}`, code, name: code, version: 1 },
  };
}

/** Segunda barbería, para verificar que el modelo nunca mezcla tenants. */
export function makeSecondTenant(): PublicTenant {
  return makePublicTenant({
    id: '20000000-0000-4000-8000-000000000002',
    slug: 'barberia-b',
    name: 'Cumbre Studio',
    template: { id: 'tpl-classic', code: 'classic', name: 'Classic', version: 1 },
    services: [
      {
        id: 'svc-b1',
        slug: 'corte-caballero',
        name: 'Corte caballero',
        description: null,
        price: 28000,
        duration_minutes: 30,
      },
    ],
    barbers: [
      {
        id: 'barber-b1',
        name: 'Elena Cárdenas',
        photo_url: null,
        bio: null,
        specialty: null,
        service_ids: ['svc-b1'],
      },
    ],
  });
}

/** Barbería recién creada: sin fotos, sin servicios, sin equipo y sin horarios. */
export function makeEmptyTenant(): PublicTenant {
  const tenant = makePublicTenant({
    id: '20000000-0000-4000-8000-000000000003',
    slug: 'barberia-nueva',
    name: 'Barbería Nueva',
    services: [],
    barbers: [],
    hours: [],
    media: [],
  });

  return {
    ...tenant,
    branding: {
      ...tenant.branding,
      tagline: null,
      description: null,
      logo_url: null,
      hero_image_url: null,
    },
    content: {
      hero_title: null,
      hero_subtitle: null,
      hero_cta_label: null,
      hero_secondary_image_url: null,
      about_title: null,
      about_body: null,
      services_title: null,
      services_subtitle: null,
      team_title: null,
      team_subtitle: null,
      booking_title: null,
      booking_subtitle: null,
    },
    contact: {
      ...tenant.contact,
      phone: null,
      whatsapp: null,
      email: null,
      address: null,
      city: null,
      department: null,
      latitude: null,
      longitude: null,
      instagram_url: null,
    },
  };
}
