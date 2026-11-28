'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('users', 'mfaSecret', { type: Sequelize.TEXT, allowNull: true });
    await queryInterface.addColumn('users', 'mfaEnabledAt', { type: Sequelize.DATE, allowNull: true });
    await queryInterface.addColumn('users', 'mfaLastStep', { type: Sequelize.BIGINT, allowNull: true });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('users', 'mfaLastStep');
    await queryInterface.removeColumn('users', 'mfaEnabledAt');
    await queryInterface.removeColumn('users', 'mfaSecret');
  },
};
