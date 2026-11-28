'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('clinic_approval_requests', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      clinicId: {
        type: Sequelize.INTEGER,
        allowNull: false,
        unique: true,
        references: { model: 'clinics', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      status: { type: Sequelize.ENUM('pending', 'approved', 'rejected'), allowNull: false, defaultValue: 'pending' },
      reviewedBy: {
        type: Sequelize.INTEGER,
        allowNull: true,
        references: { model: 'users', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },
      reviewedAt: { type: Sequelize.DATE, allowNull: true },
      rejectionReason: { type: Sequelize.TEXT, allowNull: true },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('clinic_approval_requests', ['status', 'createdAt'], { name: 'clinic_approval_status_created_idx' });
    // Preserve already pending registrations created before the request table existed.
    await queryInterface.sequelize.query(
      "INSERT INTO clinic_approval_requests (clinicId, status, createdAt, updatedAt) SELECT c.id, 'pending', c.createdAt, c.updatedAt FROM clinics c WHERE c.status = 'pending'"
    );
  },

  async down(queryInterface) {
    await queryInterface.dropTable('clinic_approval_requests');
  },
};
