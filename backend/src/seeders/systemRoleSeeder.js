'use strict';

const { Role } = require('../models');
const { SYSTEM_ROLES } = require('./data');

/** Creates platform roles and the shared clinic system role templates (clinicId = null). Idempotent. */
async function seedSystemRoles() {
  for (const def of SYSTEM_ROLES) {
    // eslint-disable-next-line no-await-in-loop
    const existing = await Role.findOne({ where: { clinicId: null, slug: def.slug } });
    if (!existing) {
      // eslint-disable-next-line no-await-in-loop
      await Role.create({
        clinicId: null,
        slug: def.slug,
        name: def.name,
        description: def.description,
        scope: def.scope,
        roleType: 'system',
        isSystem: true,
        isActive: true,
      });
    }
  }
  return SYSTEM_ROLES.length;
}

module.exports = { seedSystemRoles };
