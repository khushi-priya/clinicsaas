'use strict';

module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'UserBranch',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      userId: { type: DataTypes.INTEGER, allowNull: false },
      clinicId: { type: DataTypes.INTEGER, allowNull: false },
      branchId: { type: DataTypes.INTEGER, allowNull: false },
    },
    { tableName: 'user_branches', timestamps: true }
  );
