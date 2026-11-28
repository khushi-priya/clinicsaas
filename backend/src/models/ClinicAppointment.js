'use strict';
module.exports = (sequelize, DataTypes) => sequelize.define('ClinicAppointment', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }, clinicId: { type: DataTypes.INTEGER, allowNull: false }, branchId: { type: DataTypes.INTEGER, allowNull: false }, patientId: { type: DataTypes.INTEGER, allowNull: false }, doctorMembershipId: { type: DataTypes.INTEGER, allowNull: false },
  appointmentDate: { type: DataTypes.DATEONLY, allowNull: false }, startTime: { type: DataTypes.TIME, allowNull: false }, endTime: { type: DataTypes.TIME, allowNull: false }, reason: { type: DataTypes.STRING(500), allowNull: true }, status: { type: DataTypes.ENUM('booked','confirmed','checked_in','completed','no_show','cancelled'), allowNull: false, defaultValue: 'booked' }, createdBy: { type: DataTypes.INTEGER, allowNull: false },
}, { tableName: 'clinic_appointments', timestamps: true });
