import { lazy, type ComponentType, type LazyExoticComponent } from 'react';
import type { TemplateCode } from '../../../types/domain';
import type { TemplateProps } from './types';

export const TEMPLATE_CODES = ['urban', 'classic', 'modern'] as const;
export const DEFAULT_TEMPLATE_CODE: TemplateCode = 'urban';

export const TEMPLATE_LABELS: Record<TemplateCode, { name: string; description: string }> = {
  urban: {
    name: 'Urban',
    description: 'Fotografía a sangre, tipografía fuerte y energía de barrio.',
  },
  classic: {
    name: 'Classic',
    description: 'Carta de precios tradicional, tipografía serif y aire de oficio.',
  },
  modern: {
    name: 'Modern',
    description: 'Minimalismo, espacio en blanco y navegación directa en móvil.',
  },
};

export function isTemplateCode(value: unknown): value is TemplateCode {
  return typeof value === 'string' && (TEMPLATE_CODES as readonly string[]).includes(value);
}

/** Un código desconocido nunca deja al tenant sin sitio: cae al template por defecto. */
export function resolveTemplateCode(value: unknown): TemplateCode {
  return isTemplateCode(value) ? value : DEFAULT_TEMPLATE_CODE;
}

/**
 * Cada template es un chunk independiente con su propio CSS: el visitante sólo
 * descarga el diseño que su barbería eligió.
 */
export const UrbanTemplateLazy = lazy(() =>
  import('./UrbanTemplate').then((module) => ({ default: module.UrbanTemplate })),
);
export const ClassicTemplateLazy = lazy(() =>
  import('./ClassicTemplate').then((module) => ({ default: module.ClassicTemplate })),
);
export const ModernTemplateLazy = lazy(() =>
  import('./ModernTemplate').then((module) => ({ default: module.ModernTemplate })),
);

export const templateRegistry: Record<
  TemplateCode,
  LazyExoticComponent<ComponentType<TemplateProps>>
> = {
  urban: UrbanTemplateLazy,
  classic: ClassicTemplateLazy,
  modern: ModernTemplateLazy,
};
