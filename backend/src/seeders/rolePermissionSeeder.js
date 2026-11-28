'use strict';

const { Role, Permission, RolePermission } = require('../models');
const { ROLE_TEMPLATES } = require('./data');

/**
 * Applies the default permission templates to system roles.
 * Only adds missing mappings - it never removes anything, so later manual platform tuning survives re-seeding.
 */
async function seedRolePermissions() {
  const perms = await Permission.findAll();
  const bySlug = new Map(perms.map((p) => [p.slug, p]));
  let added = 0;

  for (const [roleSlug, permSlugs] of Object.entries(ROLE_TEMPLATES)) {
    // eslint-disable-next-line no-await-in-loop
    const role = await Role.findOne({ where: { clinicId: null, slug: roleSlug } });
    if (!role) throw new Error(`System role "${roleSlug}" missing - run the system role seeder first`);
    // Existing Doctor roles keep their historical mappings; add only the minimal permissions required
    // for the consultation workspace so re-seeding cannot widen unrelated Doctor access.
    if (roleSlug === 'doctor' && await RolePermission.count({ where: { roleId: role.id } })) {
      for (const slug of ['consultations.update', 'consultations.finalize', 'medical_records.history.view', 'lab.view', 'lab.orders.create', 'lab.orders.view', 'lab.catalogue.view', 'lab.reports.view']) {
        const perm = bySlug.get(slug);
        if (!perm) throw new Error(`Permission "${slug}" missing - run the permission seeder first`);
        // eslint-disable-next-line no-await-in-loop
        const [, created] = await RolePermission.findOrCreate({ where: { roleId: role.id, permissionId: perm.id }, defaults: { roleId: role.id, permissionId: perm.id } });
        if (created) added += 1;
      }
      continue;
    }
    for (const slug of permSlugs) {
      const perm = bySlug.get(slug);
      if (!perm) throw new Error(`Permission "${slug}" missing - run the permission seeder first`);
      // eslint-disable-next-line no-await-in-loop
      const [, created] = await RolePermission.findOrCreate({
        where: { roleId: role.id, permissionId: perm.id },
        defaults: { roleId: role.id, permissionId: perm.id },
      });
      if (created) added += 1;
    }
  }
  return added;
}

module.exports = { seedRolePermissions };
