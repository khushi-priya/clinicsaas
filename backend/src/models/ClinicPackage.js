'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('ClinicPackage', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  clinicId: { type: DataTypes.INTEGER, allowNull: false },
  name: { type: DataTypes.STRING(150), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: true },
  price: { type: DataTypes.DECIMAL(10, 2), allowNull: false },
  validityDays: { type: DataTypes.INTEGER, allowNull: false },
  usageLimit: { type: DataTypes.INTEGER, allowNull: true },
  status: { type: DataTypes.ENUM('active', 'inactive'), allowNull: false, defaultValue: 'active' },
}, { tableName: 'clinic_packages', timestamps: true });
