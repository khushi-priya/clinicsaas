'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('clinic_appointments', 'appointmentType', {
      type: Sequelize.ENUM('new_consultation', 'follow_up', 'walk_in'),
      allowNull: false,
      defaultValue: 'new_consultation',
    });
    await queryInterface.addColumn('clinic_appointments', 'followUpOfConsultationId', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: 'clinic_consultations', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });
    await queryInterface.addIndex('clinic_appointments', ['clinicId', 'followUpOfConsultationId'], { name: 'clinic_followup_appointment_idx' });

    await queryInterface.createTable('clinic_prescriptions', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      clinicId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'clinics', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'CASCADE' },
      branchId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'branches', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'RESTRICT' },
      patientId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'clinic_patients', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'RESTRICT' },
      consultationId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'clinic_consultations', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'RESTRICT' },
      doctorMembershipId: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'clinic_memberships', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'RESTRICT' },
      medicines: { type: Sequelize.JSON, allowNull: false },
      notes: { type: Sequelize.STRING(2000), allowNull: true },
      status: { type: Sequelize.ENUM('active', 'cancelled'), allowNull: false, defaultValue: 'active' },
      createdBy: { type: Sequelize.INTEGER, allowNull: false, references: { model: 'users', key: 'id' }, onUpdate: 'CASCADE', onDelete: 'RESTRICT' },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('clinic_prescriptions', ['clinicId', 'consultationId', 'createdAt'], { name: 'clinic_prescription_consultation_idx' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('clinic_prescriptions');
    await queryInterface.removeIndex('clinic_appointments', 'clinic_followup_appointment_idx');
    await queryInterface.removeColumn('clinic_appointments', 'followUpOfConsultationId');
    await queryInterface.removeColumn('clinic_appointments', 'appointmentType');
  },
};
