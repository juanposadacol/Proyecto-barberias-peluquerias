import type { PublicTenant } from '../../../types/domain';
import type { SiteModel } from '../siteModel';

/**
 * Contrato único de un template público. Los tres reciben exactamente lo mismo
 * y ninguno recibe acceso directo a Supabase: la agenda y los datos llegan ya
 * resueltos por la capa compartida.
 */
export interface TemplateProps {
  model: SiteModel;
  tenant: PublicTenant;
  hostname: string;
}
