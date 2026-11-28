'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('BranchWorkingHour', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  branchId: { type: DataTypes.INTEGER, allowNull: false },
  dayOfWeek: { type: DataTypes.INTEGER, allowNull: false },
  sessionIndex: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  startTime: { type: DataTypes.TIME, allowNull: false },
  endTime: { type: DataTypes.TIME, allowNull: false },
}, { tableName: 'branch_working_hours', timestamps: true });
