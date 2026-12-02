'use strict';

const { MATRIX_PERMISSION_SLUGS, PERMISSIONS } = require('../seeders/data');

module.exports = {
  async up(queryInterface) {
    const rows = PERMISSIONS.filter((permission) => MATRIX_PERMISSION_SLUGS.includes(permission.slug))
      .map((permission) => ({ ...permission, createdAt: new Date(), updatedAt: new Date() }));
    if (rows.length) await queryInterface.bulkInsert('permissions', rows, { ignoreDuplicates: true });
  },

  async down(queryInterface, Sequelize) {
    if (!MATRIX_PERMISSION_SLUGS.length) return;
    const slugs = MATRIX_PERMISSION_SLUGS;
    await queryInterface.sequelize.query(
      'DELETE rp FROM role_permissions rp INNER JOIN permissions p ON p.id = rp.permissionId WHERE p.slug IN (:slugs)',
      { replacements: { slugs } },
    );
    await queryInterface.bulkDelete('permissions', { slug: { [Sequelize.Op.in]: slugs } });
  },
};
