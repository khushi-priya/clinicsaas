import { usePermissions } from '../../hooks/usePermissions';

/** Hides UI the user cannot use. Purely cosmetic - the API enforces the same permission. */
export default function PermissionGuard({ permission, anyOf, allOf, fallback = null, children }) {
  const { can, canAny, canAll } = usePermissions();
  let ok = true;
  if (permission) ok = can(permission);
  if (ok && anyOf) ok = canAny(anyOf);
  if (ok && allOf) ok = canAll(allOf);
  return ok ? children : fallback;
}
