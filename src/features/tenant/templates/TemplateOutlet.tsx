import type { TemplateCode } from '../../../types/domain';
import {
  ClassicTemplateLazy,
  ModernTemplateLazy,
  UrbanTemplateLazy,
  resolveTemplateCode,
} from './registry';
import type { TemplateProps } from './types';

/**
 * Punto único donde `template_id` se convierte en un diseño concreto.
 * La selección es explícita para que cada template siga siendo un chunk
 * estático y analizable, y para que un código desconocido caiga en el diseño
 * por defecto en vez de dejar la barbería sin sitio.
 */
export function TemplateOutlet({ code, ...props }: TemplateProps & { code: TemplateCode }) {
  switch (resolveTemplateCode(code)) {
    case 'classic':
      return <ClassicTemplateLazy {...props} />;
    case 'modern':
      return <ModernTemplateLazy {...props} />;
    default:
      return <UrbanTemplateLazy {...props} />;
  }
}
