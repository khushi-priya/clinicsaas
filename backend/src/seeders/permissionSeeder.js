'use strict';

const { Permission } = require('../models');
const { PERMISSIONS } = require('./data');

/** Idempotent: safe to run on every deploy. */
async function seedPermissions() {
  for (const perm of PERMISSIONS) {
    // eslint-disable-next-line no-await-in-loop
    const [row, created] = await Permission.findOrCreate({ where: { slug: perm.slug }, defaults: perm });
    if (!created && (row.name !== perm.name || row.module !== perm.module)) {
      // eslint-disable-next-line no-await-in-loop
      await row.update({ name: perm.name, module: perm.module, description: perm.description });
    }
  }
  return PERMISSIONS.length;
}

module.exports = { seedPermissions };
