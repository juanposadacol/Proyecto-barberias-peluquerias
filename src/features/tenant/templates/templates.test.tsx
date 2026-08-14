import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { makeEmptyTenant, makePublicTenant, withTemplate } from '../../../test/fixtures';
import type { PublicTenant, TemplateCode } from '../../../types/domain';
import { buildSiteModel } from '../siteModel';
import { ClassicTemplate } from './ClassicTemplate';
import { ModernTemplate } from './ModernTemplate';
import { UrbanTemplate } from './UrbanTemplate';
import { TEMPLATE_CODES, resolveTemplateCode, templateRegistry } from './registry';

const TEMPLATES = {
  urban: UrbanTemplate,
  classic: ClassicTemplate,
  modern: ModernTemplate,
} as const;

function renderTemplate(code: TemplateCode, tenant: PublicTenant = makePublicTenant()) {
  const Template = TEMPLATES[code];
  const scoped = withTemplate(tenant, code);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });

  const result = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <Template model={buildSiteModel(scoped)} tenant={scoped} hostname="barberia-a.test" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...result, queryClient };
}

describe('registro de templates', () => {
  it('cubre exactamente los tres códigos soportados', () => {
    expect(Object.keys(templateRegistry).sort()).toEqual([...TEMPLATE_CODES].sort());
  });

  it('un código desconocido cae en el diseño por defecto en vez de dejar la barbería sin sitio', () => {
    expect(resolveTemplateCode('urban')).toBe('urban');
    expect(resolveTemplateCode('classic')).toBe('classic');
    expect(resolveTemplateCode('inexistente')).toBe('urban');
    expect(resolveTemplateCode(null)).toBe('urban');
  });
});

describe.each(TEMPLATE_CODES)('template %s', (code) => {
  it('muestra los servicios reales con precio y duración', () => {
    renderTemplate(code);

    expect(screen.getByRole('heading', { level: 3, name: 'Corte clásico' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'Barba premium' })).toBeInTheDocument();
    expect(screen.getAllByText(/30\.000/).length).toBeGreaterThan(0);
  });

  it('presenta al equipo con su fotografía y ofrece reservar con ese barbero', () => {
    renderTemplate(code);

    expect(screen.getByRole('heading', { level: 3, name: 'Mateo Ríos' })).toBeInTheDocument();
    expect(screen.getByAltText('Mateo Ríos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Reservar con Mateo/i })).toHaveAttribute(
      'href',
      '#reservar',
    );
  });

  it('integra la misma agenda pública y su llamado a la acción', () => {
    renderTemplate(code);

    expect(screen.getByRole('combobox', { name: /servicio/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /confirmar reserva/i })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Reservar cita/i }).length).toBeGreaterThan(0);
  });

  it('usa un solo h1 y encabezados jerárquicos', () => {
    renderTemplate(code);

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThan(0);
  });

  it('publica el horario agrupado y el contacto de la barbería', () => {
    renderTemplate(code);

    expect(screen.getByText('Lunes a Viernes')).toBeInTheDocument();
    expect(screen.getAllByText('09:00 – 19:00').length).toBeGreaterThan(0);
    expect(screen.getByText('Domingo')).toBeInTheDocument();
    expect(screen.getAllByText('Cerrado').length).toBeGreaterThan(0);
  });

  it('se renderiza sin datos, sin fotos y sin horarios', () => {
    renderTemplate(code, makeEmptyTenant());

    expect(screen.getByRole('heading', { level: 1, name: 'Barbería Nueva' })).toBeInTheDocument();
    expect(screen.getByText(/se publicará muy pronto/i)).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 3, name: 'Mateo Ríos' })).not.toBeInTheDocument();
  });
});

describe('los tres diseños son propuestas visuales distintas', () => {
  it('cada uno usa su propia estructura de marcado', () => {
    const urban = renderTemplate('urban').container;
    const classic = renderTemplate('classic').container;
    const modern = renderTemplate('modern').container;

    expect(urban.querySelector('.urban-site')).not.toBeNull();
    expect(classic.querySelector('.classic-site')).not.toBeNull();
    expect(modern.querySelector('.modern-site')).not.toBeNull();

    // Elementos característicos que ningún otro diseño replica.
    expect(urban.querySelector('.urban-ticker')).not.toBeNull();
    expect(classic.querySelector('.classic-menu__leader')).not.toBeNull();
    expect(modern.querySelector('.modern-sticky-cta')).not.toBeNull();

    expect(classic.querySelector('.urban-ticker')).toBeNull();
    expect(modern.querySelector('.classic-menu__leader')).toBeNull();
    expect(urban.querySelector('.modern-sticky-cta')).toBeNull();
  });

  it('classic presenta los servicios como carta y modern como tabla de precios', () => {
    const classic = renderTemplate('classic').container;
    const modern = renderTemplate('modern').container;

    expect(classic.querySelectorAll('.classic-menu li')).toHaveLength(2);
    expect(modern.querySelectorAll('.modern-services li')).toHaveLength(2);
    expect(classic.querySelector('.modern-services')).toBeNull();
  });

  it('classic publica el horario en una tabla accesible', () => {
    const { container } = renderTemplate('classic');
    const table = container.querySelector('table.classic-hours');

    expect(table).not.toBeNull();
    expect(within(table as HTMLElement).getByText('Lunes a Viernes')).toBeInTheDocument();
  });
});
