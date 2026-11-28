'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('media_assets', 'relatedEntityId', { type: Sequelize.INTEGER, allowNull: true });
    await queryInterface.addIndex('media_assets', ['clinicId', 'purpose', 'relatedEntityId']);
  },
  async down(queryInterface) {
    await queryInterface.removeIndex('media_assets', ['clinicId', 'purpose', 'relatedEntityId']);
    await queryInterface.removeColumn('media_assets', 'relatedEntityId');
  },
};
