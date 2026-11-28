// UI helpers only (hide buttons / menu entries). The server enforces every permission.
export const hasPermission = (permissions, slug) => Array.isArray(permissions) && permissions.includes(slug);
export const hasAll = (permissions, slugs = []) => slugs.every((s) => hasPermission(permissions, s));
export const hasAny = (permissions, slugs = []) => slugs.some((s) => hasPermission(permissions, s));

export function groupPermissions(modules) {
  return (modules || []).map((m) => ({ ...m, permissions: [...m.permissions].sort((a, b) => a.slug.localeCompare(b.slug)) }));
}
