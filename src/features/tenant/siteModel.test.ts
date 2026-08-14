import { describe, expect, it } from 'vitest';
import {
  makeEmptyTenant,
  makePublicTenant,
  makeSecondTenant,
  withTemplate,
} from '../../test/fixtures';
import { buildSiteModel, groupHours, tenantInitials, whatsappUrl } from './siteModel';

describe('modelo del sitio público', () => {
  it('expone los datos reales del tenant sin inventar contenido', () => {
    const model = buildSiteModel(makePublicTenant());

    expect(model.name).toBe('Barbería A');
    expect(model.hero.title).toBe('Tu mejor versión empieza aquí');
    expect(model.hero.ctaLabel).toBe('Reservar cita');
    expect(model.services.items).toHaveLength(2);
    expect(model.team.items).toHaveLength(1);
    expect(model.locationLabel).toBe('Bogotá, Cundinamarca');
  });

  it('sólo publica en la galería los medios marcados como galería', () => {
    const model = buildSiteModel(makePublicTenant());

    expect(model.gallery.map((item) => item.url)).toEqual([
      'https://cdn.test/g1.jpg',
      'https://cdn.test/g2.jpg',
    ]);
    expect(model.gallery[1]?.alt).toBe('Trabajo de Barbería A');
  });

  it('el modelo es idéntico en los tres diseños salvo el código de template', () => {
    const tenant = makePublicTenant();
    const urban = buildSiteModel(withTemplate(tenant, 'urban'));
    const classic = buildSiteModel(withTemplate(tenant, 'classic'));
    const modern = buildSiteModel(withTemplate(tenant, 'modern'));

    expect(classic.templateCode).toBe('classic');
    expect(modern.templateCode).toBe('modern');
    expect({ ...classic, templateCode: 'urban' }).toEqual(urban);
    expect({ ...modern, templateCode: 'urban' }).toEqual(urban);
  });

  it('no mezcla datos entre Barbería A y Barbería B', () => {
    const a = buildSiteModel(makePublicTenant());
    const b = buildSiteModel(makeSecondTenant());

    expect(a.id).not.toBe(b.id);
    expect(b.services.items.map((service) => service.id)).toEqual(['svc-b1']);
    expect(b.team.items.map((barber) => barber.id)).toEqual(['barber-b1']);
    expect(a.services.items.some((service) => service.id.startsWith('svc-b'))).toBe(false);
  });

  it('degrada con dignidad cuando la barbería aún no tiene datos', () => {
    const model = buildSiteModel(makeEmptyTenant());

    expect(model.hero.title).toBe('Barbería Nueva');
    expect(model.hero.ctaLabel).toBe('Reservar cita');
    expect(model.hero.imageUrl).toBeNull();
    expect(model.about).toBeNull();
    expect(model.services.items).toEqual([]);
    expect(model.gallery).toEqual([]);
    expect(model.contact.whatsappUrl).toBeNull();
    expect(model.social).toEqual([]);
    expect(model.navigation.map((item) => item.key)).toEqual(['contacto']);
  });

  it('agrupa los días con el mismo horario y marca los cerrados', () => {
    const groups = groupHours(makePublicTenant().hours);

    expect(groups[0]).toMatchObject({
      label: 'Lunes a Viernes',
      range: '09:00 – 19:00',
    });
    expect(groups[1]).toMatchObject({ label: 'Sábado', range: '10:00 – 16:00' });
    expect(groups.at(-1)).toMatchObject({ label: 'Domingo', range: null });
  });

  it('construye enlaces de WhatsApp sólo con números utilizables', () => {
    expect(whatsappUrl('+57 300 555 0101')).toBe('https://wa.me/573005550101');
    expect(whatsappUrl('123')).toBeNull();
    expect(whatsappUrl(null)).toBeNull();
  });

  it('deriva iniciales legibles para barberías sin logo', () => {
    expect(tenantInitials('El Patrón Barber Club')).toBe('EP');
    expect(tenantInitials('Cumbre')).toBe('CU');
    expect(tenantInitials('   ')).toBe('··');
  });
});
