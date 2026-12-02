'use strict';
module.exports = (sequelize, DataTypes) => sequelize.define('ClinicTriageRecord', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  clinicId: { type: DataTypes.INTEGER, allowNull: false }, branchId: { type: DataTypes.INTEGER, allowNull: false },
  patientId: { type: DataTypes.INTEGER, allowNull: false }, appointmentId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
  status: { type: DataTypes.ENUM('draft', 'completed'), allowNull: false, defaultValue: 'draft' },
  chiefComplaint: { type: DataTypes.TEXT, allowNull: true }, symptoms: { type: DataTypes.TEXT, allowNull: true },
  allergyStatus: { type: DataTypes.ENUM('unknown', 'no_known_allergies', 'allergies_present'), allowNull: false, defaultValue: 'unknown' },
  allergyDetails: { type: DataTypes.TEXT, allowNull: true }, currentMedications: { type: DataTypes.TEXT, allowNull: true },
  medicalHistory: { type: DataTypes.TEXT, allowNull: true }, surgicalHistory: { type: DataTypes.TEXT, allowNull: true },
  observations: { type: DataTypes.TEXT, allowNull: true }, enteredBy: { type: DataTypes.INTEGER, allowNull: false },
  completedBy: { type: DataTypes.INTEGER, allowNull: true }, completedAt: { type: DataTypes.DATE, allowNull: true },
}, { tableName: 'clinic_triage_records', timestamps: true, indexes: [{ unique: true, fields: ['clinicId', 'appointmentId'], name: 'clinic_triage_appointment_unique' }] });
