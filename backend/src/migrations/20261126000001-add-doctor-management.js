'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addIndex('clinic_memberships', ['id', 'clinicId'], { unique: true, name: 'membership_id_clinic_unique' });
    await queryInterface.createTable('doctor_profiles', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      clinicId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'clinics', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      membershipId: { type: Sequelize.INTEGER, allowNull: false },
      qualifications: { type: Sequelize.STRING(255), allowNull: true },
      specialities: { type: Sequelize.JSON, allowNull: false },
      registrationNumber: { type: Sequelize.STRING(100), allowNull: true },
      experienceYears: { type: Sequelize.SMALLINT, allowNull: true },
      biography: { type: Sequelize.TEXT, allowNull: true },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('doctor_profiles', ['membershipId'], { unique: true, name: 'doctor_profile_membership_unique' });
    await queryInterface.addConstraint('doctor_profiles', { type: 'foreign key', name: 'doctor_profile_membership_clinic_fk', fields: ['membershipId', 'clinicId'], references: { table: 'clinic_memberships', fields: ['id', 'clinicId'] }, onUpdate: 'CASCADE', onDelete: 'CASCADE' });

    await queryInterface.createTable('doctor_branch_settings', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      clinicId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'clinics', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      membershipId: { type: Sequelize.INTEGER, allowNull: false },
      branchId: { type: Sequelize.INTEGER, allowNull: false },
      consultationFee: { type: Sequelize.DECIMAL(10, 2), allowNull: true },
      slotMinutes: { type: Sequelize.SMALLINT, allowNull: false, defaultValue: 15 },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('doctor_branch_settings', ['membershipId', 'branchId'], { unique: true, name: 'doctor_branch_setting_unique' });
    await queryInterface.addConstraint('doctor_branch_settings', { type: 'foreign key', name: 'doctor_setting_membership_clinic_fk', fields: ['membershipId', 'clinicId'], references: { table: 'clinic_memberships', fields: ['id', 'clinicId'] }, onUpdate: 'CASCADE', onDelete: 'CASCADE' });
    await queryInterface.addConstraint('doctor_branch_settings', { type: 'foreign key', name: 'doctor_setting_branch_clinic_fk', fields: ['branchId', 'clinicId'], references: { table: 'branches', fields: ['id', 'clinicId'] }, onUpdate: 'CASCADE', onDelete: 'CASCADE' });

    await queryInterface.createTable('doctor_schedules', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      clinicId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'clinics', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      membershipId: { type: Sequelize.INTEGER, allowNull: false },
      branchId: { type: Sequelize.INTEGER, allowNull: false },
      dayOfWeek: { type: Sequelize.INTEGER, allowNull: false },
      sessionIndex: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      startTime: { type: Sequelize.TIME, allowNull: false },
      endTime: { type: Sequelize.TIME, allowNull: false },
      slotMinutes: { type: Sequelize.SMALLINT, allowNull: false, defaultValue: 15 },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('doctor_schedules', ['membershipId', 'branchId', 'dayOfWeek', 'sessionIndex'], { unique: true, name: 'doctor_schedule_session_unique' });
    await queryInterface.addConstraint('doctor_schedules', { type: 'foreign key', name: 'doctor_schedule_membership_clinic_fk', fields: ['membershipId', 'clinicId'], references: { table: 'clinic_memberships', fields: ['id', 'clinicId'] }, onUpdate: 'CASCADE', onDelete: 'CASCADE' });
    await queryInterface.addConstraint('doctor_schedules', { type: 'foreign key', name: 'doctor_schedule_branch_clinic_fk', fields: ['branchId', 'clinicId'], references: { table: 'branches', fields: ['id', 'clinicId'] }, onUpdate: 'CASCADE', onDelete: 'CASCADE' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('doctor_schedules');
    await queryInterface.dropTable('doctor_branch_settings');
    await queryInterface.dropTable('doctor_profiles');
    await queryInterface.removeIndex('clinic_memberships', 'membership_id_clinic_unique');
  },
};
