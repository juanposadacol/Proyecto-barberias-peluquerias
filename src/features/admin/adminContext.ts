import { useOutletContext } from 'react-router-dom';
import type { TenantMembership } from '../../types/domain';

export interface AdminContextValue {
  membership: TenantMembership;
  canManage: boolean;
}

export function useAdminContext() {
  return useOutletContext<AdminContextValue>();
}
