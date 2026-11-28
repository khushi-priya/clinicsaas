'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('clinics', 'registrationNumber', { type: Sequelize.STRING(100), allowNull: true });
    await queryInterface.addColumn('clinics', 'website', { type: Sequelize.STRING(255), allowNull: true });
    await queryInterface.addColumn('clinics', 'doctorCount', { type: Sequelize.INTEGER, allowNull: true });
    await queryInterface.addColumn('clinics', 'staffCount', { type: Sequelize.INTEGER, allowNull: true });
    await queryInterface.addColumn('clinics', 'description', { type: Sequelize.TEXT, allowNull: true });
  },

  async down(queryInterface) {
    await queryInterface.removeColumn('clinics', 'description');
    await queryInterface.removeColumn('clinics', 'staffCount');
    await queryInterface.removeColumn('clinics', 'doctorCount');
    await queryInterface.removeColumn('clinics', 'website');
    await queryInterface.removeColumn('clinics', 'registrationNumber');
  },
};
