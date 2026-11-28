'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('media_assets', 'storedFilename', { type: Sequelize.STRING(255), allowNull: true });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('media_assets', 'storedFilename');
  },
};
