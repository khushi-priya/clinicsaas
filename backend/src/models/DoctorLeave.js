'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('DoctorLeave', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  clinicId: { type: DataTypes.INTEGER, allowNull: false },
  membershipId: { type: DataTypes.INTEGER, allowNull: false },
  branchId: { type: DataTypes.INTEGER, allowNull: false },
  startDate: { type: DataTypes.DATEONLY, allowNull: false },
  endDate: { type: DataTypes.DATEONLY, allowNull: false },
  reason: { type: DataTypes.STRING(500), allowNull: true },
  status: { type: DataTypes.ENUM('active', 'cancelled'), allowNull: false, defaultValue: 'active' },
}, { tableName: 'doctor_leaves', timestamps: true });
