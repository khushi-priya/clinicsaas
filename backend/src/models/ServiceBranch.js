'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('ServiceBranch', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  clinicId: { type: DataTypes.INTEGER, allowNull: false },
  serviceId: { type: DataTypes.INTEGER, allowNull: false },
  branchId: { type: DataTypes.INTEGER, allowNull: false },
}, { tableName: 'clinic_service_branches', timestamps: true });
