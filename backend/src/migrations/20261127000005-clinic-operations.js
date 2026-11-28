'use strict';
module.exports = {
  async up(q, S) {
    const { DataTypes } = S;
    const ts = { createdAt: { type: DataTypes.DATE, allowNull: false, defaultValue: S.literal('CURRENT_TIMESTAMP') }, updatedAt: { type: DataTypes.DATE, allowNull: false, defaultValue: S.literal('CURRENT_TIMESTAMP') } };
    const fk = (table, nullable = false) => ({ type: DataTypes.INTEGER, allowNull: nullable, references: { model: table, key: 'id' }, onUpdate: 'CASCADE', onDelete: 'RESTRICT' });
    const opts = { charset: 'utf8mb4', collate: 'utf8mb4_unicode_ci' };
    await q.createTable('clinic_patients', { id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }, clinicId: fk('clinics'), patientNumber: { type: DataTypes.STRING(40), allowNull: false }, firstName: { type: DataTypes.STRING(100), allowNull: false }, lastName: { type: DataTypes.STRING(100), allowNull: false }, dateOfBirth: { type: DataTypes.DATEONLY }, gender: { type: DataTypes.ENUM('male','female','other','unspecified'), allowNull: false, defaultValue: 'unspecified' }, phone: { type: DataTypes.STRING(30) }, email: { type: DataTypes.STRING(190) }, address: { type: DataTypes.STRING(255) }, city: { type: DataTypes.STRING(100) }, state: { type: DataTypes.STRING(100) }, postalCode: { type: DataTypes.STRING(20) }, emergencyContactName: { type: DataTypes.STRING(150) }, emergencyContactPhone: { type: DataTypes.STRING(30) }, bloodGroup: { type: DataTypes.STRING(5) }, medicalHistory: { type: DataTypes.TEXT }, status: { type: DataTypes.ENUM('active','inactive'), allowNull: false, defaultValue: 'active' }, createdBy: fk('users'), ...ts }, opts);
    await q.addIndex('clinic_patients', ['clinicId','patientNumber'], { unique: true, name: 'clinic_patients_number_unique' });
    await q.addIndex('clinic_patients', ['clinicId','phone'], { name: 'clinic_patients_phone_idx' });
    await q.createTable('clinic_appointments', { id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }, clinicId: fk('clinics'), branchId: fk('branches'), patientId: fk('clinic_patients'), doctorMembershipId: fk('clinic_memberships'), appointmentDate: { type: DataTypes.DATEONLY, allowNull: false }, startTime: { type: DataTypes.TIME, allowNull: false }, endTime: { type: DataTypes.TIME, allowNull: false }, reason: { type: DataTypes.STRING(500) }, status: { type: DataTypes.ENUM('booked','confirmed','checked_in','completed','no_show','cancelled'), allowNull: false, defaultValue: 'booked' }, createdBy: fk('users'), ...ts }, opts);
    await q.addIndex('clinic_appointments', ['clinicId','branchId','appointmentDate','startTime'], { name: 'clinic_appt_schedule_idx' });
    await q.addIndex('clinic_appointments', ['clinicId','patientId','appointmentDate'], { name: 'clinic_appt_patient_idx' });
    await q.createTable('clinic_queue_entries', { id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }, clinicId: fk('clinics'), branchId: fk('branches'), appointmentId: fk('clinic_appointments'), queueDate: { type: DataTypes.DATEONLY, allowNull: false }, tokenNumber: { type: DataTypes.INTEGER, allowNull: false }, status: { type: DataTypes.ENUM('waiting','called','in_consultation','completed','skipped'), allowNull: false, defaultValue: 'waiting' }, ...ts }, opts);
    await q.addIndex('clinic_queue_entries', ['branchId','queueDate','tokenNumber'], { unique: true, name: 'clinic_queue_token_unique' });
  },
  async down(q) { await q.dropTable('clinic_queue_entries'); await q.dropTable('clinic_appointments'); await q.dropTable('clinic_patients'); },
};
