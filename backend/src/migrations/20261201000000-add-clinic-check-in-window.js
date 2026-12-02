'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    const fk = (table, nullable = false) => ({ type: Sequelize.INTEGER, allowNull: nullable, references: { model: table, key: 'id' }, onUpdate: 'CASCADE', onDelete: 'RESTRICT' });
    await queryInterface.addColumn('clinics', 'checkInEarlyMinutes', {
      type: Sequelize.SMALLINT.UNSIGNED,
      allowNull: false,
      defaultValue: 30,
    });
    await queryInterface.addColumn('clinic_appointments', 'checkedInAt', {
      type: Sequelize.DATE,
      allowNull: true,
    });
    await queryInterface.sequelize.query(
      "UPDATE clinic_appointments a LEFT JOIN clinic_queue_entries q ON q.appointmentId = a.id SET a.checkedInAt = COALESCE(q.createdAt, a.updatedAt) WHERE a.status = 'checked_in' AND a.checkedInAt IS NULL"
    );
    await queryInterface.addColumn('clinic_queue_entries', 'triageCompletedBy', {
      type: Sequelize.INTEGER,
      allowNull: true,
      references: { model: 'users', key: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'SET NULL',
    });
    await queryInterface.addColumn('clinic_queue_entries', 'triageCompletedAt', {
      type: Sequelize.DATE,
      allowNull: true,
    });
    await queryInterface.createTable('clinic_triage_records', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true },
      clinicId: fk('clinics'), branchId: fk('branches'), patientId: fk('clinic_patients'), appointmentId: { ...fk('clinic_appointments'), unique: true },
      status: { type: Sequelize.ENUM('draft', 'completed'), allowNull: false, defaultValue: 'draft' },
      chiefComplaint: { type: Sequelize.TEXT, allowNull: true }, symptoms: { type: Sequelize.TEXT, allowNull: true },
      allergyStatus: { type: Sequelize.ENUM('unknown', 'no_known_allergies', 'allergies_present'), allowNull: false, defaultValue: 'unknown' },
      allergyDetails: { type: Sequelize.TEXT, allowNull: true }, currentMedications: { type: Sequelize.TEXT, allowNull: true },
      medicalHistory: { type: Sequelize.TEXT, allowNull: true }, surgicalHistory: { type: Sequelize.TEXT, allowNull: true },
      observations: { type: Sequelize.TEXT, allowNull: true }, enteredBy: fk('users'), completedBy: fk('users', true), completedAt: { type: Sequelize.DATE, allowNull: true },
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    }, { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' });
    await queryInterface.addIndex('clinic_triage_records', ['clinicId', 'appointmentId'], { unique: true, name: 'clinic_triage_appointment_unique' });
  },
  async down(queryInterface) {
    await queryInterface.dropTable('clinic_triage_records');
    await queryInterface.removeColumn('clinic_queue_entries', 'triageCompletedAt');
    await queryInterface.removeColumn('clinic_queue_entries', 'triageCompletedBy');
    await queryInterface.removeColumn('clinic_appointments', 'checkedInAt');
    await queryInterface.removeColumn('clinics', 'checkInEarlyMinutes');
  },
};
