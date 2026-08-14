import { describe, expect, it } from 'vitest';
import { makeEmptyTenant, makePublicTenant } from '../../test/fixtures';
import { buildSeoDocument } from './seo';
import { buildSiteModel } from './siteModel';

describe('SEO por tenant', () => {
  it('deriva título, descripción y canonical de la barbería', () => {
    const tenant = makePublicTenant();
    const seo = buildSeoDocument(buildSiteModel(tenant), tenant, 'https://barberia-a.test');

    expect(seo.title).toBe('Barbería A · Barbería en Bogotá, Cundinamarca');
    expect(seo.description).toBe('Barbería de barrio con estándar de estudio.');
    expect(seo.canonical).toBe('https://barberia-a.test/');
    expect(seo.ogImage).toBe('https://cdn.test/hero-a.jpg');
  });

  it('prefiere los textos SEO configurados en el panel', () => {
    const tenant = makePublicTenant();
    tenant.seo = {
      title: 'Barbería A · Reserva en línea',
      description: 'Agenda tu corte en segundos.',
      og_image_url: 'https://cdn.test/og.jpg',
      favicon_url: 'https://cdn.test/favicon.png',
    };
    const seo = buildSeoDocument(buildSiteModel(tenant), tenant, 'https://barberia-a.test');

    expect(seo.title).toBe('Barbería A · Reserva en línea');
    expect(seo.description).toBe('Agenda tu corte en segundos.');
    expect(seo.ogImage).toBe('https://cdn.test/og.jpg');
    expect(seo.favicon).toBe('https://cdn.test/favicon.png');
  });

  it('recorta descripciones largas al límite indexable', () => {
    const tenant = makePublicTenant();
    tenant.branding.description = 'Barbería. '.repeat(60);
    const seo = buildSeoDocument(buildSiteModel(tenant), tenant, null);

    expect(seo.description.length).toBeLessThanOrEqual(160);
    expect(seo.description.endsWith('…')).toBe(true);
    expect(seo.canonical).toBeNull();
  });

  it('publica datos estructurados de negocio local con horarios y servicios', () => {
    const tenant = makePublicTenant();
    const jsonLd = buildSeoDocument(buildSiteModel(tenant), tenant, 'https://barberia-a.test')
      .jsonLd as Record<string, unknown>;

    expect(jsonLd['@type']).toBe('HairSalon');
    expect(jsonLd.name).toBe('Barbería A');
    expect(jsonLd.openingHoursSpecification).toHaveLength(6);
    expect(jsonLd.makesOffer).toHaveLength(2);
    expect(jsonLd.geo).toMatchObject({ latitude: 4.6533, longitude: -74.0836 });
  });

  it('genera SEO utilizable para una barbería recién creada', () => {
    const tenant = makeEmptyTenant();
    const seo = buildSeoDocument(buildSiteModel(tenant), tenant, null);

    expect(seo.title).toBe('Barbería Nueva · Barbería');
    expect(seo.description).toContain('Barbería Nueva');
    expect(seo.ogImage).toBeNull();
  });
});
