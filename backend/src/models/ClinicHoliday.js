'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('ClinicHoliday', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  clinicId: { type: DataTypes.INTEGER, allowNull: false },
  startDate: { type: DataTypes.DATEONLY, allowNull: false },
  endDate: { type: DataTypes.DATEONLY, allowNull: true },
  name: { type: DataTypes.STRING(150), allowNull: false },
  kind: { type: DataTypes.ENUM('holiday', 'closure'), allowNull: false, defaultValue: 'holiday' },
}, { tableName: 'clinic_holidays', timestamps: true });
