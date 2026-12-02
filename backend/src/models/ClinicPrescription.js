'use strict';
module.exports = (sequelize, DataTypes) => sequelize.define('ClinicPrescription', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  clinicId: { type: DataTypes.INTEGER, allowNull: false },
  branchId: { type: DataTypes.INTEGER, allowNull: false },
  patientId: { type: DataTypes.INTEGER, allowNull: false },
  consultationId: { type: DataTypes.INTEGER, allowNull: false },
  doctorMembershipId: { type: DataTypes.INTEGER, allowNull: false },
  medicines: { type: DataTypes.JSON, allowNull: false },
  notes: { type: DataTypes.STRING(2000), allowNull: true },
  status: { type: DataTypes.ENUM('active', 'cancelled'), allowNull: false, defaultValue: 'active' },
  createdBy: { type: DataTypes.INTEGER, allowNull: false },
}, { tableName: 'clinic_prescriptions', timestamps: true });
