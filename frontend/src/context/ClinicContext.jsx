import { createContext, useContext, useMemo } from 'react';
import { AuthContext } from './AuthContext';

export const ClinicContext = createContext({ activeClinic: null, memberships: [], role: null, branchAccess: null });

export function ClinicProvider({ children }) {
  const { auth } = useContext(AuthContext);
  const value = useMemo(
    () => ({
      activeClinic: auth?.activeClinic || null,
      memberships: auth?.memberships || [],
      role: auth?.activeMembership || null,
      branchAccess: auth?.branchAccess || { allBranches: false, branchIds: [] },
      hasMultipleClinics: (auth?.memberships || []).length > 1,
    }),
    [auth]
  );
  return <ClinicContext.Provider value={value}>{children}</ClinicContext.Provider>;
}
