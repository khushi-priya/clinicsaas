'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('ClinicWorkingHour', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  clinicId: { type: DataTypes.INTEGER, allowNull: false },
  dayOfWeek: { type: DataTypes.INTEGER, allowNull: false },
  sessionIndex: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  startTime: { type: DataTypes.TIME, allowNull: false },
  endTime: { type: DataTypes.TIME, allowNull: false },
}, { tableName: 'clinic_working_hours', timestamps: true });
