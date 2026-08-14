import { useEffect } from 'react';
import type { PublicTenant } from '../../types/domain';
import type { SiteModel } from './siteModel';

/**
 * SEO técnico básico por tenant: título, descripción, canonical, Open Graph,
 * favicon y datos estructurados. Todo se deriva de la configuración de la
 * barbería; no hay textos de una barbería concreta en el código.
 */

export interface SeoDocument {
  title: string;
  description: string;
  canonical: string | null;
  ogTitle: string;
  ogDescription: string;
  ogImage: string | null;
  ogType: string;
  favicon: string | null;
  themeColor: string;
  jsonLd: Record<string, unknown>;
}

const MAX_DESCRIPTION = 160;

function truncate(value: string, max = MAX_DESCRIPTION): string {
  const normalized = value.replace(/\s+/g, ' ').trim();
  if (normalized.length <= max) return normalized;
  return `${normalized.slice(0, max - 1).trimEnd()}…`;
}

export function buildSeoDocument(
  model: SiteModel,
  tenant: PublicTenant,
  origin: string | null,
): SeoDocument {
  const seo = tenant.seo;
  const locationSuffix = model.locationLabel ? ` en ${model.locationLabel}` : '';
  const title = seo.title?.trim() || `${model.name} · Barbería${locationSuffix}`;

  const fallbackDescription =
    model.description ||
    model.hero.subtitle ||
    `Reserva tu cita en ${model.name}${locationSuffix}. ${model.services.items.length} servicios disponibles con agenda en línea.`;

  const description = truncate(seo.description?.trim() || fallbackDescription);
  const image = seo.og_image_url?.trim() || model.hero.imageUrl || model.logoUrl;

  return {
    title,
    description,
    canonical: origin ? `${origin.replace(/\/$/, '')}/` : null,
    ogTitle: title,
    ogDescription: description,
    ogImage: image,
    ogType: 'website',
    favicon: seo.favicon_url?.trim() || model.logoUrl,
    themeColor: tenant.branding.primary_color,
    jsonLd: buildLocalBusinessJsonLd(model, tenant, origin),
  };
}

function buildLocalBusinessJsonLd(
  model: SiteModel,
  tenant: PublicTenant,
  origin: string | null,
): Record<string, unknown> {
  const openingHours = tenant.hours.map((hour) => ({
    '@type': 'OpeningHoursSpecification',
    dayOfWeek: `https://schema.org/${
      ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][hour.weekday]
    }`,
    opens: hour.opens_at.slice(0, 5),
    closes: hour.closes_at.slice(0, 5),
  }));

  return {
    '@context': 'https://schema.org',
    '@type': 'HairSalon',
    name: model.name,
    description: model.description ?? undefined,
    url: origin ?? undefined,
    image: model.hero.imageUrl ?? model.logoUrl ?? undefined,
    logo: model.logoUrl ?? undefined,
    telephone: model.contact.phone ?? undefined,
    email: model.contact.email ?? undefined,
    priceRange: priceRange(model),
    address: model.contact.address
      ? {
          '@type': 'PostalAddress',
          streetAddress: tenant.contact.address ?? undefined,
          addressLocality: tenant.contact.city ?? undefined,
          addressRegion: tenant.contact.department ?? undefined,
          addressCountry: 'CO',
        }
      : undefined,
    geo:
      tenant.contact.latitude !== null && tenant.contact.longitude !== null
        ? {
            '@type': 'GeoCoordinates',
            latitude: tenant.contact.latitude,
            longitude: tenant.contact.longitude,
          }
        : undefined,
    openingHoursSpecification: openingHours.length ? openingHours : undefined,
    sameAs: model.social.length ? model.social.map((link) => link.url) : undefined,
    makesOffer: model.services.items.map((service) => ({
      '@type': 'Offer',
      itemOffered: { '@type': 'Service', name: service.name },
      price: service.price,
      priceCurrency: model.currency,
    })),
  };
}

function priceRange(model: SiteModel): string | undefined {
  const prices = model.services.items.map((service) => service.price).filter((price) => price > 0);
  if (!prices.length) return undefined;
  return prices.length === 1 || Math.min(...prices) === Math.max(...prices) ? '$' : '$$';
}

function upsertMeta(selector: string, attributes: Record<string, string>): void {
  let element = document.head.querySelector<HTMLMetaElement>(selector);
  if (!element) {
    element = document.createElement('meta');
    document.head.append(element);
  }
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
}

function upsertLink(rel: string, href: string | null): void {
  const selector = `link[rel="${rel}"][data-tenant-seo="true"]`;
  const existing = document.head.querySelector<HTMLLinkElement>(selector);
  if (!href) {
    existing?.remove();
    return;
  }
  const element = existing ?? document.createElement('link');
  element.setAttribute('rel', rel);
  element.setAttribute('data-tenant-seo', 'true');
  element.setAttribute('href', href);
  if (!existing) document.head.append(element);
}

/** Aplica el documento SEO al `head` real. Sin dependencias externas. */
export function useDocumentSeo(seo: SeoDocument | null): void {
  useEffect(() => {
    if (!seo) return;

    document.title = seo.title;
    upsertMeta('meta[name="description"]', { name: 'description', content: seo.description });
    upsertMeta('meta[property="og:title"]', { property: 'og:title', content: seo.ogTitle });
    upsertMeta('meta[property="og:description"]', {
      property: 'og:description',
      content: seo.ogDescription,
    });
    upsertMeta('meta[property="og:type"]', { property: 'og:type', content: seo.ogType });
    upsertMeta('meta[name="theme-color"]', { name: 'theme-color', content: seo.themeColor });
    upsertMeta('meta[name="twitter:card"]', {
      name: 'twitter:card',
      content: seo.ogImage ? 'summary_large_image' : 'summary',
    });
    if (seo.ogImage) {
      upsertMeta('meta[property="og:image"]', { property: 'og:image', content: seo.ogImage });
    }
    if (seo.canonical) {
      upsertMeta('meta[property="og:url"]', { property: 'og:url', content: seo.canonical });
    }

    upsertLink('canonical', seo.canonical);
    upsertLink('icon', seo.favicon);

    const scriptId = 'tenant-json-ld';
    let script = document.getElementById(scriptId) as HTMLScriptElement | null;
    if (!script) {
      script = document.createElement('script');
      script.id = scriptId;
      script.type = 'application/ld+json';
      document.head.append(script);
    }
    script.textContent = JSON.stringify(seo.jsonLd);

    return () => {
      document.getElementById(scriptId)?.remove();
    };
  }, [seo]);
}
