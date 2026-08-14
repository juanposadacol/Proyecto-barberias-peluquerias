import type { PublicBarber, PublicService, PublicTenant } from '../../types/domain';

/**
 * Modelo de vista único del sitio público.
 *
 * Los tres templates renderizan este objeto y nada más: así la diferencia entre
 * urban, classic y modern queda restringida a la presentación y ningún template
 * puede introducir reglas de negocio propias ni datos de demostración.
 */

export interface SiteSection {
  id: string;
  eyebrow: string;
  title: string;
  subtitle: string | null;
}

export interface SiteHero {
  eyebrow: string;
  title: string;
  subtitle: string | null;
  ctaLabel: string;
  imageUrl: string | null;
  secondaryImageUrl: string | null;
  imageAlt: string;
}

export interface SiteHours {
  label: string;
  range: string | null;
  weekdays: number[];
}

export interface SiteLink {
  key: string;
  label: string;
  url: string;
}

export interface SiteGalleryItem {
  url: string;
  alt: string;
}

export interface SiteModel {
  id: string;
  slug: string;
  name: string;
  templateCode: PublicTenant['template']['code'];
  timezone: string;
  currency: string;
  logoUrl: string | null;
  initials: string;
  tagline: string | null;
  description: string | null;
  locationLabel: string | null;
  hero: SiteHero;
  about: { title: string; body: string } | null;
  services: { section: SiteSection; items: PublicService[] };
  team: { section: SiteSection; items: PublicBarber[] };
  booking: { section: SiteSection };
  gallery: SiteGalleryItem[];
  hours: SiteHours[];
  contact: {
    phone: string | null;
    whatsappUrl: string | null;
    email: string | null;
    address: string | null;
    mapUrl: string | null;
  };
  social: SiteLink[];
  navigation: SiteLink[];
}

export const BOOKING_ANCHOR = 'reservar';

const WEEKDAY_LABELS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const WEEKDAY_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

function clean(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export function tenantInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((word) => /[\p{L}\p{N}]/u.test(word));
  const [first, second] = words;
  if (!first) return '··';
  if (!second) return first.slice(0, 2).toUpperCase();
  return `${first.charAt(0)}${second.charAt(0)}`.toUpperCase();
}

export function whatsappUrl(phone: string | null, message?: string): string | null {
  const digits = clean(phone)?.replace(/\D/g, '');
  if (!digits || digits.length < 10) return null;
  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${digits}${query}`;
}

export function formatHourRange(opens: string, closes: string): string {
  return `${opens.slice(0, 5)} – ${closes.slice(0, 5)}`;
}

/**
 * Agrupa días consecutivos con el mismo horario ("Lunes a Viernes 09:00 – 19:00")
 * y deja explícitos los días cerrados, para que ningún template invente horarios.
 */
export function groupHours(hours: PublicTenant['hours']): SiteHours[] {
  const byWeekday = new Map<number, string[]>();
  for (const hour of hours) {
    const list = byWeekday.get(hour.weekday) ?? [];
    list.push(formatHourRange(hour.opens_at, hour.closes_at));
    byWeekday.set(hour.weekday, list);
  }

  // La semana comercial empieza en lunes; el domingo se muestra al final.
  const ordered = [1, 2, 3, 4, 5, 6, 0];
  const groups: SiteHours[] = [];

  for (const weekday of ordered) {
    const range = byWeekday.get(weekday)?.join(' · ') ?? null;
    const previous = groups.at(-1);
    if (previous && previous.range === range) {
      const firstWeekday = previous.weekdays[0] ?? weekday;
      previous.weekdays.push(weekday);
      previous.label =
        previous.weekdays.length === 2
          ? `${weekdayLabel(firstWeekday)} y ${weekdayLabel(weekday)}`
          : `${weekdayLabel(firstWeekday)} a ${weekdayLabel(weekday)}`;
      continue;
    }
    groups.push({ label: weekdayLabel(weekday), range, weekdays: [weekday] });
  }

  return groups;
}

export function weekdayLabel(weekday: number): string {
  return WEEKDAY_LABELS[weekday] ?? '';
}

export function shortWeekday(weekday: number): string {
  return WEEKDAY_SHORT[weekday] ?? '';
}

export function buildSiteModel(tenant: PublicTenant): SiteModel {
  const content = tenant.content;
  const branding = tenant.branding;
  const contact = tenant.contact;

  const city = clean(contact.city);
  const department = clean(contact.department);
  const locationLabel = city && department ? `${city}, ${department}` : (city ?? department);

  const tagline = clean(branding.tagline);
  const description = clean(branding.description);

  const gallery: SiteGalleryItem[] = tenant.media
    .filter((item) => item.kind === 'gallery')
    .map((item) => ({ url: item.url, alt: clean(item.alt) ?? `Trabajo de ${tenant.name}` }));

  const social: SiteLink[] = (
    [
      { key: 'instagram', label: 'Instagram', url: contact.instagram_url },
      { key: 'facebook', label: 'Facebook', url: contact.facebook_url },
      { key: 'tiktok', label: 'TikTok', url: contact.tiktok_url },
      { key: 'youtube', label: 'YouTube', url: contact.youtube_url },
      { key: 'website', label: 'Sitio web', url: contact.website_url },
    ] as const
  ).flatMap(({ key, label, url }) => {
    const href = clean(url);
    return href ? [{ key, label, url: href }] : [];
  });

  const services = tenant.services;
  const team = tenant.barbers;

  const navigation: SiteLink[] = [
    services.length ? { key: 'servicios', label: 'Servicios', url: '#servicios' } : null,
    team.length ? { key: 'equipo', label: 'Equipo', url: '#equipo' } : null,
    gallery.length ? { key: 'galeria', label: 'Galería', url: '#galeria' } : null,
    { key: 'contacto', label: 'Contacto', url: '#contacto' },
  ].filter((item): item is SiteLink => item !== null);

  const aboutBody = clean(content.about_body) ?? description;

  return {
    id: tenant.id,
    slug: tenant.slug,
    name: tenant.name,
    templateCode: tenant.template.code,
    timezone: tenant.timezone,
    currency: tenant.currency,
    logoUrl: clean(branding.logo_url),
    initials: tenantInitials(tenant.name),
    tagline,
    description,
    locationLabel,
    hero: {
      eyebrow: locationLabel ? `Barbería · ${locationLabel}` : 'Barbería',
      title: clean(content.hero_title) ?? tagline ?? tenant.name,
      subtitle: clean(content.hero_subtitle) ?? description,
      ctaLabel: clean(content.hero_cta_label) ?? 'Reservar cita',
      imageUrl: clean(branding.hero_image_url),
      secondaryImageUrl: clean(content.hero_secondary_image_url),
      imageAlt: `Ambiente de ${tenant.name}`,
    },
    about: aboutBody
      ? { title: clean(content.about_title) ?? `Sobre ${tenant.name}`, body: aboutBody }
      : null,
    services: {
      section: {
        id: 'servicios',
        eyebrow: 'Lo que hacemos',
        title: clean(content.services_title) ?? 'Servicios',
        subtitle: clean(content.services_subtitle),
      },
      items: services,
    },
    team: {
      section: {
        id: 'equipo',
        eyebrow: 'Nuestro equipo',
        title: clean(content.team_title) ?? 'Barberos',
        subtitle: clean(content.team_subtitle),
      },
      items: team,
    },
    booking: {
      section: {
        id: BOOKING_ANCHOR,
        eyebrow: 'Agenda en línea',
        title: clean(content.booking_title) ?? 'Reserva tu cita',
        subtitle: clean(content.booking_subtitle) ?? 'Disponibilidad real, sin llamadas.',
      },
    },
    gallery,
    hours: groupHours(tenant.hours),
    contact: {
      phone: clean(contact.phone),
      whatsappUrl: whatsappUrl(contact.whatsapp, `Hola ${tenant.name}, quiero reservar una cita.`),
      email: clean(contact.email),
      address: [clean(contact.address), locationLabel].filter(Boolean).join(', ') || null,
      mapUrl:
        clean(contact.google_maps_url) ??
        (contact.latitude !== null && contact.longitude !== null
          ? `https://www.google.com/maps/search/?api=1&query=${contact.latitude},${contact.longitude}`
          : null),
    },
    social,
    navigation,
  };
}
