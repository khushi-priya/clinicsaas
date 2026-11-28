'use strict';

const { Op } = require('sequelize');
const {
  sequelize, Role, Permission, RolePermission, ClinicMembership, Invitation,
} = require('../models');
const permissionService = require('./permissionService');
const audit = require('./auditService');
const { slugify } = require('../utils/identifiers');
const { AppError, badRequest, conflict, forbidden, notFound } = require('../utils/errors');
const { AUDIT, ROLE_TYPE, ROLE_SCOPE, CLINIC_SYSTEM_ROLES } = require('../utils/constants');

// slugify() produces hyphens, system slugs use underscores - compare in one normalised form.
const normaliseSlug = (s) => String(s).replace(/_/g, '-');
const RESERVED_SLUGS = new Set([...CLINIC_SYSTEM_ROLES, 'super_admin', 'patient'].map(normaliseSlug));

/** Roles a clinic may see/assign: its own custom roles + the shared clinic-level system role templates. */
const visibleWhere = (clinicId) => ({
  scope: ROLE_SCOPE.CLINIC,
  [Op.or]: [{ clinicId }, { clinicId: null, roleType: ROLE_TYPE.SYSTEM }],
});

async function findVisibleRole(clinicId, roleId, options = {}) {
  const role = await Role.findOne({ where: { id: roleId, ...visibleWhere(clinicId) }, ...options });
  // Identical response for "does not exist" and "belongs to another clinic" (no tenant probing).
  if (!role) throw notFound('Role not found');
  return role;
}

function assertCustom(role) {
  if (role.isSystem || role.roleType !== ROLE_TYPE.CUSTOM) {
    throw forbidden('System roles are predefined templates and cannot be modified. Duplicate the role to customise it.', { code: 'SYSTEM_ROLE_IMMUTABLE' });
  }
}

/** Actors may only manage roles whose permissions they fully hold themselves. */
async function assertWithinAuthority(ctx, role) {
  const perms = await permissionService.permissionsOfRole(role.id);
  if (!permissionService.canDelegateAll(ctx.permissions, perms)) {
    throw forbidden('This role grants permissions above your own authority', { code: 'ROLE_ABOVE_AUTHORITY' });
  }
  return perms;
}

async function assertNameFree(clinicId, name, ignoreRoleId) {
  const slug = slugify(name);
  if (!slug) throw badRequest('Role name must contain letters or numbers', { code: 'VALIDATION_ERROR', errors: [{ field: 'name', message: 'Invalid name' }] });
  if (RESERVED_SLUGS.has(normaliseSlug(slug))) {
    throw conflict('This name is reserved for a system role', { code: 'ROLE_NAME_RESERVED', errors: [{ field: 'name', message: 'Reserved name' }] });
  }
  const existing = await Role.findOne({ where: { clinicId, slug } });
  if (existing && existing.id !== ignoreRoleId) {
    throw conflict('A role with this name already exists', { code: 'ROLE_NAME_TAKEN', errors: [{ field: 'name', message: 'Already exists' }] });
  }
  return slug;
}

async function serialize(role, { clinicId, withPermissions = false } = {}) {
  const [permissionRows, memberCount] = await Promise.all([
    Role.findByPk(role.id, { include: [{ model: Permission, as: 'permissions', through: { attributes: [] } }] }),
    ClinicMembership.count({ where: { roleId: role.id, clinicId, status: { [Op.in]: ['active', 'pending', 'suspended'] } } }),
  ]);
  const permissions = permissionRows ? permissionRows.permissions : [];
  return {
    id: role.id,
    name: role.name,
    slug: role.slug,
    description: role.description,
    roleType: role.roleType,
    isSystem: role.isSystem,
    isActive: role.isActive,
    isEditable: role.roleType === ROLE_TYPE.CUSTOM && role.clinicId === clinicId,
    permissionCount: permissions.length,
    memberCount,
    ...(withPermissions ? { permissions: permissions.map((p) => ({ id: p.id, slug: p.slug, name: p.name, module: p.module })) } : {}),
  };
}

async function listRoles(ctx) {
  const roles = await Role.findAll({ where: visibleWhere(ctx.clinicId), order: [['roleType', 'ASC'], ['name', 'ASC']] });
  return Promise.all(roles.map((r) => serialize(r, { clinicId: ctx.clinicId })));
}

async function getRole(ctx, roleId) {
  const role = await findVisibleRole(ctx.clinicId, roleId);
  return serialize(role, { clinicId: ctx.clinicId, withPermissions: true });
}

async function getPermissionCatalog(ctx) {
  const catalog = await permissionService.clinicCatalog();
  const byModule = {};
  catalog.forEach((p) => {
    byModule[p.module] = byModule[p.module] || [];
    byModule[p.module].push({ id: p.id, slug: p.slug, name: p.name, module: p.module, grantable: ctx.permissions.has(p.slug) });
  });
  return Object.entries(byModule).map(([module, permissions]) => ({ module, permissions }));
}

async function writePermissions(role, permissionRows, transaction) {
  await RolePermission.destroy({ where: { roleId: role.id }, transaction });
  if (permissionRows.length) {
    await RolePermission.bulkCreate(permissionRows.map((p) => ({ roleId: role.id, permissionId: p.id })), { transaction });
  }
}

async function createRole(req, ctx, actor, { name, description, permissions }) {
  const slug = await assertNameFree(ctx.clinicId, name);
  const permissionRows = await permissionService.resolveRequestedPermissions(permissions);
  permissionService.assertCanDelegate(ctx.permissions, permissionRows.map((p) => p.slug));

  const role = await sequelize.transaction(async (transaction) => {
    // clinicId always comes from the authenticated tenant - never from the request.
    const created = await Role.create(
      { clinicId: ctx.clinicId, name, slug, description: description || null, roleType: ROLE_TYPE.CUSTOM, scope: ROLE_SCOPE.CLINIC, isSystem: false, isActive: true },
      { transaction }
    );
    await writePermissions(created, permissionRows, transaction);
    await audit.log({ userId: actor.id, clinicId: ctx.clinicId, action: AUDIT.ROLE_CREATED, entityType: 'role', entityId: created.id, req, metadata: { name, permissions: permissionRows.map((p) => p.slug) }, transaction });
    return created;
  });
  return serialize(role, { clinicId: ctx.clinicId, withPermissions: true });
}

async function updateRole(req, ctx, actor, roleId, { name, description }) {
  const role = await findVisibleRole(ctx.clinicId, roleId);
  assertCustom(role);
  await assertWithinAuthority(ctx, role);
  const patch = {};
  if (name !== undefined && name !== role.name) {
    await assertNameFree(ctx.clinicId, name, role.id);
    patch.name = name;
    patch.slug = slugify(name);
  }
  if (description !== undefined) patch.description = description;
  if (Object.keys(patch).length) {
    await role.update(patch);
    await audit.log({ userId: actor.id, clinicId: ctx.clinicId, action: AUDIT.ROLE_UPDATED, entityType: 'role', entityId: role.id, req, metadata: { fields: Object.keys(patch) } });
  }
  return serialize(role, { clinicId: ctx.clinicId, withPermissions: true });
}

async function setPermissions(req, ctx, actor, roleId, requested) {
  const role = await findVisibleRole(ctx.clinicId, roleId);
  assertCustom(role);
  const before = await assertWithinAuthority(ctx, role);
  const permissionRows = await permissionService.resolveRequestedPermissions(requested);
  permissionService.assertCanDelegate(ctx.permissions, permissionRows.map((p) => p.slug));

  await sequelize.transaction(async (transaction) => {
    await writePermissions(role, permissionRows, transaction);
    await audit.log({
      userId: actor.id,
      clinicId: ctx.clinicId,
      action: AUDIT.ROLE_PERMISSIONS_CHANGED,
      entityType: 'role',
      entityId: role.id,
      req,
      metadata: { before, after: permissionRows.map((p) => p.slug) },
      transaction,
    });
  });
  return serialize(role, { clinicId: ctx.clinicId, withPermissions: true });
}

async function duplicateRole(req, ctx, actor, roleId, { name }) {
  const source = await findVisibleRole(ctx.clinicId, roleId);
  const sourcePerms = await assertWithinAuthority(ctx, source);
  const newName = name || `Copy of ${source.name}`;
  const rows = await permissionService.resolveRequestedPermissions(sourcePerms.filter((s) => !s.startsWith('platform.')));
  return createRole(req, ctx, actor, { name: newName, description: source.description || undefined, permissions: rows.map((r) => r.slug) });
}

async function setStatus(req, ctx, actor, roleId, isActive) {
  const role = await findVisibleRole(ctx.clinicId, roleId);
  assertCustom(role);
  await assertWithinAuthority(ctx, role);
  if (!isActive && role.id === ctx.role.id) {
    throw forbidden('You cannot deactivate your own role', { code: 'CANNOT_DEACTIVATE_OWN_ROLE' });
  }
  await role.update({ isActive });
  await audit.log({ userId: actor.id, clinicId: ctx.clinicId, action: AUDIT.ROLE_STATUS_CHANGED, entityType: 'role', entityId: role.id, req, metadata: { isActive } });
  return serialize(role, { clinicId: ctx.clinicId });
}

async function deleteRole(req, ctx, actor, roleId) {
  const role = await findVisibleRole(ctx.clinicId, roleId);
  assertCustom(role);
  await assertWithinAuthority(ctx, role);
  const [members, invites] = await Promise.all([
    ClinicMembership.count({ where: { roleId: role.id } }),
    Invitation.count({ where: { roleId: role.id } }),
  ]);
  if (members || invites) {
    throw new AppError(409, 'This role is still in use by employees or invitations. Reassign them, or deactivate the role instead.', { code: 'ROLE_IN_USE' });
  }
  await role.destroy();
  await audit.log({ userId: actor.id, clinicId: ctx.clinicId, action: AUDIT.ROLE_DELETED, entityType: 'role', entityId: role.id, req, metadata: { name: role.name } });
}

/** Used by employee flows: returns the role if it may be assigned by this actor, otherwise throws. */
async function getAssignableRole(ctx, roleId) {
  const role = await Role.findOne({ where: { id: roleId, ...visibleWhere(ctx.clinicId) } });
  if (!role || !role.isActive) {
    throw badRequest('Selected role is not available', { code: 'INVALID_ROLE', errors: [{ field: 'roleId', message: 'Role not available' }] });
  }
  if (role.slug === 'clinic_owner' && role.isSystem) {
    throw forbidden('The clinic owner role cannot be assigned to employees', { code: 'ROLE_NOT_ASSIGNABLE' });
  }
  const perms = await permissionService.permissionsOfRole(role.id);
  permissionService.assertCanDelegate(ctx.permissions, perms);
  return role;
}

module.exports = {
  listRoles,
  getRole,
  getPermissionCatalog,
  createRole,
  updateRole,
  setPermissions,
  duplicateRole,
  setStatus,
  deleteRole,
  getAssignableRole,
};
