'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('PackageService', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  clinicId: { type: DataTypes.INTEGER, allowNull: false },
  packageId: { type: DataTypes.INTEGER, allowNull: false },
  serviceId: { type: DataTypes.INTEGER, allowNull: false },
  quantity: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
}, { tableName: 'clinic_package_services', timestamps: true });
