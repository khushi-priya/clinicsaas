'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('PackageBranch', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  clinicId: { type: DataTypes.INTEGER, allowNull: false },
  packageId: { type: DataTypes.INTEGER, allowNull: false },
  branchId: { type: DataTypes.INTEGER, allowNull: false },
}, { tableName: 'clinic_package_branches', timestamps: true });
