import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { authService } from '../services/authService';
import { setCsrfToken } from '../services/api';

export const AuthContext = createContext(null);

/**
 * Holds the server-provided auth snapshot (user, memberships, active clinic, permissions).
 * The snapshot is a UI convenience; the backend re-checks everything on each request.
 */
export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sessionExpired, setSessionExpired] = useState(false);
  const [suspended, setSuspended] = useState(false);

  const apply = useCallback((data) => {
    if (data?.csrfToken) setCsrfToken(data.csrfToken);
    const { csrfToken, ...rest } = data || {};
    setAuth(data ? rest : null);
    return rest;
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await authService.me();
      return apply(res.data);
    } catch {
      setAuth(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, [apply]);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    const onExpired = () => { setAuth((current) => { if (current) setSessionExpired(true); return null; }); };
    const onSuspended = () => { setAuth(null); setSuspended(true); };
    window.addEventListener('auth:expired', onExpired);
    window.addEventListener('auth:suspended', onSuspended);
    return () => {
      window.removeEventListener('auth:expired', onExpired);
      window.removeEventListener('auth:suspended', onSuspended);
    };
  }, []);

  const login = useCallback(async (credentials) => {
    const res = await authService.login(credentials);
    if (res.data?.mfaRequired) {
      // password accepted, second factor still outstanding: no session yet
      if (res.data.csrfToken) setCsrfToken(res.data.csrfToken);
      return { mfaRequired: true };
    }
    setSessionExpired(false);
    setSuspended(false);
    return apply(res.data);
  }, [apply]);

  const verifyMfa = useCallback(async (code) => {
    const res = await authService.mfaVerify(code);
    setSessionExpired(false);
    setSuspended(false);
    return apply(res.data);
  }, [apply]);

  const adoptSession = useCallback((data) => { setSessionExpired(false); return apply(data); }, [apply]);

  const selectClinic = useCallback(async (clinicId) => {
    const res = await authService.selectClinic(clinicId);
    return apply(res.data);
  }, [apply]);

  const logout = useCallback(async () => {
    try { await authService.logout(); } catch { /* session may already be gone */ }
    setAuth(null);
    setSessionExpired(false);
  }, []);

  const clearFlags = useCallback(() => { setSessionExpired(false); setSuspended(false); }, []);

  const value = useMemo(
    () => ({ auth, loading, sessionExpired, suspended, isAuthenticated: Boolean(auth), login, verifyMfa, logout, refresh, selectClinic, adoptSession, clearFlags }),
    [auth, loading, sessionExpired, suspended, login, verifyMfa, logout, refresh, selectClinic, adoptSession, clearFlags]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
