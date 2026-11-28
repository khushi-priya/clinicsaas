import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { usePermissions } from '../../hooks/usePermissions';
import LoadingSpinner from './LoadingSpinner';
import { LOGIN_PATH } from '../../utils/constants';
import { dashboardFor } from '../../utils/roleRedirect';

/**
 * UX guard: sends visitors to the right login / page. NOT a security boundary.
 * Props: portal ('staff' | 'admin' | 'patient'), permission, anyOf.
 */
export default function ProtectedRoute({ portal = 'staff', permission, anyOf, children }) {
  const { auth, loading, sessionExpired, suspended } = useAuth();
  const { can, canAny } = usePermissions();
  const location = useLocation();

  if (loading) return <LoadingSpinner fullScreen label="Checking your session…" />;
  if (suspended) return <Navigate to="/account-suspended" replace />;
  if (!auth) {
    if (sessionExpired) return <Navigate to="/session-expired" replace state={{ portal }} />;
    return <Navigate to={LOGIN_PATH[portal]} replace state={{ from: location.pathname }} />;
  }
  if (auth.portal !== portal) return <Navigate to="/unauthorized" replace />;
  if (portal === 'staff' && auth.requiresClinicSelection) return <Navigate to="/select-clinic" replace />;
  if (portal === 'staff' && !auth.activeClinic) return <Navigate to="/unauthorized" replace />;
  if (permission && !can(permission)) return <Navigate to="/unauthorized" replace />;
  if (anyOf && !canAny(anyOf)) return <Navigate to="/unauthorized" replace />;
  return children || <Outlet />;
}

/** Redirects already signed-in visitors away from login/registration pages. */
export function PublicOnlyRoute({ children }) {
  const { auth, loading } = useAuth();
  if (loading) return <LoadingSpinner fullScreen />;
  if (auth) return <Navigate to={dashboardFor(auth)} replace />;
  return children;
}
