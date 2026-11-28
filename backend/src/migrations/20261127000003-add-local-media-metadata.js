'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('media_assets', 'originalFilename', { type: Sequelize.STRING(255), allowNull: true });
    await queryInterface.addColumn('media_assets', 'mimeType', { type: Sequelize.STRING(40), allowNull: true });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('media_assets', 'mimeType');
    await queryInterface.removeColumn('media_assets', 'originalFilename');
  },
};
