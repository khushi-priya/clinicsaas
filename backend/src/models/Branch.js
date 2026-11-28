'use strict';

module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'Branch',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      clinicId: { type: DataTypes.INTEGER, allowNull: false },
      name: { type: DataTypes.STRING(150), allowNull: false },
      branchCode: { type: DataTypes.STRING(30), allowNull: false },
      branchType: { type: DataTypes.STRING(80), allowNull: true },
      email: { type: DataTypes.STRING(190), allowNull: true },
      phone: { type: DataTypes.STRING(20), allowNull: true },
      address: { type: DataTypes.STRING(255), allowNull: true },
      addressLine2: { type: DataTypes.STRING(255), allowNull: true },
      postalCode: { type: DataTypes.STRING(20), allowNull: true },
      city: { type: DataTypes.STRING(100), allowNull: true },
      state: { type: DataTypes.STRING(100), allowNull: true },
      country: { type: DataTypes.STRING(100), allowNull: true },
      managerUserId: { type: DataTypes.INTEGER, allowNull: true },
      status: { type: DataTypes.ENUM('active', 'inactive'), allowNull: false, defaultValue: 'active' },
    },
    { tableName: 'branches', timestamps: true }
  );
