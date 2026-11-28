'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('doctor_leaves', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      clinicId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'clinics', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      membershipId: { type: Sequelize.INTEGER, allowNull: false },
      branchId: { type: Sequelize.INTEGER, allowNull: false },
      startDate: { type: Sequelize.DATEONLY, allowNull: false },
      endDate: { type: Sequelize.DATEONLY, allowNull: false },
      reason: { type: Sequelize.STRING(500), allowNull: true },
      status: { type: Sequelize.ENUM('active', 'cancelled'), allowNull: false, defaultValue: 'active' },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('doctor_leaves', ['clinicId', 'membershipId', 'branchId', 'status', 'startDate', 'endDate'], { name: 'doctor_leave_lookup_idx' });
    await queryInterface.addConstraint('doctor_leaves', { type: 'foreign key', name: 'doctor_leave_membership_clinic_fk', fields: ['membershipId', 'clinicId'], references: { table: 'clinic_memberships', fields: ['id', 'clinicId'] }, onUpdate: 'CASCADE', onDelete: 'CASCADE' });
    await queryInterface.addConstraint('doctor_leaves', { type: 'foreign key', name: 'doctor_leave_branch_clinic_fk', fields: ['branchId', 'clinicId'], references: { table: 'branches', fields: ['id', 'clinicId'] }, onUpdate: 'CASCADE', onDelete: 'CASCADE' });
  },
  async down(queryInterface) { await queryInterface.dropTable('doctor_leaves'); },
};
