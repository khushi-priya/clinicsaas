import { createContext, useContext, useMemo } from 'react';
import { AuthContext } from './AuthContext';
import { hasAll, hasAny, hasPermission } from '../utils/permissionHelpers';

export const PermissionContext = createContext({ permissions: [], can: () => false, canAll: () => false, canAny: () => false });

export function PermissionProvider({ children }) {
  const { auth } = useContext(AuthContext);
  const value = useMemo(() => {
    const permissions = auth?.permissions || [];
    return {
      permissions,
      can: (slug) => hasPermission(permissions, slug),
      canAll: (slugs) => hasAll(permissions, slugs),
      canAny: (slugs) => hasAny(permissions, slugs),
    };
  }, [auth]);
  return <PermissionContext.Provider value={value}>{children}</PermissionContext.Provider>;
}
