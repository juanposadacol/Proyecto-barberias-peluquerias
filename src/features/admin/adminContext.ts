import { useOutletContext } from 'react-router-dom';
import type { TenantMembership } from '../../types/domain';

export interface AdminContextValue {
  membership: TenantMembership;
  /** Membresías activas del usuario: habilita el cambio de barbería. */
  memberships: TenantMembership[];
  canManage: boolean;
  isPlatformAdmin: boolean;
  selectBarberia: (barberiaId: string) => void;
}

export function useAdminContext() {
  return useOutletContext<AdminContextValue>();
}

const STORAGE_KEY = 'barberias.selected-tenant';

export function readSelectedBarberia(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeSelectedBarberia(barberiaId: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, barberiaId);
  } catch {
    // El panel sigue funcionando sin persistencia de la selección.
  }
}
