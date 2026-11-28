'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('clinics', 'websiteHeadline', { type: Sequelize.STRING(180), allowNull: true });
    await queryInterface.addColumn('clinics', 'websitePublished', { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('clinics', 'websitePublished');
    await queryInterface.removeColumn('clinics', 'websiteHeadline');
  },
};
