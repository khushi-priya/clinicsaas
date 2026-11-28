'use strict';

module.exports = (sequelize, DataTypes) => sequelize.define('BranchHoliday', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  branchId: { type: DataTypes.INTEGER, allowNull: false },
  date: { type: DataTypes.DATEONLY, allowNull: false },
  name: { type: DataTypes.STRING(150), allowNull: false },
}, { tableName: 'branch_holidays', timestamps: true });
