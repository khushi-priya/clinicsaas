'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('clinic_queue_entries', 'triageSkippedBy', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });
    await queryInterface.addColumn('clinic_queue_entries', 'triageSkippedAt', { type: Sequelize.DATE, allowNull: true });
  },
  async down(queryInterface) {
    await queryInterface.removeColumn('clinic_queue_entries', 'triageSkippedAt');
    await queryInterface.removeColumn('clinic_queue_entries', 'triageSkippedBy');
  },
};
