'use strict';

const { Permission, Role, UserBranch, Branch } = require('../models');
const { badRequest, forbidden } = require('../utils/errors');
const { PLATFORM_MODULE } = require('../seeders/data');

/** Permission slugs of a role (single query via the Role <-> Permission association). */
async function permissionsOfRole(roleId) {
  const role = await Role.findByPk(roleId, {
    include: [{ model: Permission, as: 'permissions', through: { attributes: [] } }],
  });
  return role ? role.permissions.map((p) => p.slug) : [];
}

/** All clinic-level permissions (platform permissions can never be granted to clinic roles). */
async function clinicCatalog() {
  const all = await Permission.findAll({ order: [['module', 'ASC'], ['slug', 'ASC']] });
  return all.filter((p) => p.module !== PLATFORM_MODULE);
}

/**
 * Validates a permission array coming from a client. Never trusts the input:
 * every slug must exist in the catalog and must be a clinic-level permission.
 * Returns the matching Permission rows.
 */
async function resolveRequestedPermissions(slugs) {
  if (!Array.isArray(slugs)) throw badRequest('permissions must be an array', { code: 'INVALID_PERMISSIONS' });
  const unique = [...new Set(slugs)];
  if (unique.some((s) => typeof s !== 'string')) {
    throw badRequest('permissions must be strings', { code: 'INVALID_PERMISSIONS' });
  }
  const catalog = await clinicCatalog();
  const bySlug = new Map(catalog.map((p) => [p.slug, p]));
  const invalid = unique.filter((s) => !bySlug.has(s));
  if (invalid.length) {
    throw badRequest('One or more permissions are invalid', {
      code: 'INVALID_PERMISSIONS',
      errors: invalid.map((slug) => ({ field: 'permissions', message: `Unknown or not assignable permission: ${slug}` })),
    });
  }
  return unique.map((s) => bySlug.get(s));
}

/** Delegation rule: you can only hand out permissions that you hold yourself. */
function assertCanDelegate(actorPermissions, requestedSlugs) {
  const missing = requestedSlugs.filter((slug) => !actorPermissions.has(slug));
  if (missing.length) {
    throw forbidden('You cannot grant permissions that you do not hold yourself', {
      code: 'PRIVILEGE_ESCALATION',
      errors: missing.map((slug) => ({ field: 'permissions', message: `Not allowed to grant: ${slug}` })),
    });
  }
}

const canDelegateAll = (actorPermissions, slugs) => slugs.every((s) => actorPermissions.has(s));
// Clinic owners administer clinic roles, but this delegation authority does not
// add those clinical permissions to the owner's own authenticated permission set.
const canGrant = (ctx, slug) => ctx.role?.slug === 'clinic_owner' || ctx.permissions.has(slug);
function canDelegateForActor(ctx, slugs) {
  return ctx.role?.slug === 'clinic_owner' || canDelegateAll(ctx.permissions, slugs);
}
function assertCanDelegateForActor(ctx, slugs) {
  if (ctx.role?.slug === 'clinic_owner') return;
  assertCanDelegate(ctx.permissions, slugs);
}

/** Branch access of a membership: all branches (branches.access_all) or the explicit assignments. */
async function branchAccessFor({ userId, clinicId, permissions }) {
  if (permissions.has('branches.access_all')) {
    const all = await Branch.findAll({ where: { clinicId, status: 'active' }, attributes: ['id'] });
    return { allBranches: true, branchIds: all.map((b) => b.id) };
  }
  const rows = await UserBranch.findAll({ where: { userId, clinicId }, attributes: ['branchId'] });
  return { allBranches: false, branchIds: rows.map((r) => r.branchId) };
}

module.exports = {
  permissionsOfRole,
  clinicCatalog,
  resolveRequestedPermissions,
  assertCanDelegate,
  canDelegateAll,
  canGrant,
  canDelegateForActor,
  assertCanDelegateForActor,
  branchAccessFor,
};
