'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('DoctorBranchSetting', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  clinicId: { type: DataTypes.INTEGER, allowNull: false },
  membershipId: { type: DataTypes.INTEGER, allowNull: false },
  branchId: { type: DataTypes.INTEGER, allowNull: false },
  consultationFee: { type: DataTypes.DECIMAL(10, 2), allowNull: true },
  slotMinutes: { type: DataTypes.SMALLINT, allowNull: false, defaultValue: 15 },
}, { tableName: 'doctor_branch_settings', timestamps: true });
