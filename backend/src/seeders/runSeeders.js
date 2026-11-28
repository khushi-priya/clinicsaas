'use strict';

const { validateEnvironment } = require('../config/environment');
const { sequelize } = require('../models');
const { seedPermissions } = require('./permissionSeeder');
const { seedSystemRoles } = require('./systemRoleSeeder');
const { seedRolePermissions } = require('./rolePermissionSeeder');
const { seedPlatformCatalog } = require('./platformCatalogSeeder');

async function runCatalogSeeders() {
  const permissions = await seedPermissions();
  const roles = await seedSystemRoles();
  const mappings = await seedRolePermissions();
  const platformCatalog = await seedPlatformCatalog();
  return { permissions, roles, mappingsAdded: mappings, platformCatalog };
}

module.exports = { runCatalogSeeders };

if (require.main === module) {
  (async () => {
    validateEnvironment();
    const result = await runCatalogSeeders();
    // eslint-disable-next-line no-console
    console.log('Seeded:', result);
    await sequelize.close();
  })().catch((err) => {
    // eslint-disable-next-line no-console
    console.error('Seeding failed:', err.message);
    process.exit(1);
  });
}
