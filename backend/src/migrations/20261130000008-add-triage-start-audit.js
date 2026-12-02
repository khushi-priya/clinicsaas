'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('clinic_queue_entries', 'triageStartedBy', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });
    await queryInterface.addColumn('clinic_queue_entries', 'triageStartedAt', {
      type: Sequelize.DATE,
      allowNull: true,
    });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('clinic_queue_entries', 'triageStartedAt');
    await queryInterface.removeColumn('clinic_queue_entries', 'triageStartedBy');
  },
};
