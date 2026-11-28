'use strict';

module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'ClinicMembership',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      userId: { type: DataTypes.INTEGER, allowNull: false },
      clinicId: { type: DataTypes.INTEGER, allowNull: false },
      roleId: { type: DataTypes.INTEGER, allowNull: false },
      status: {
        type: DataTypes.ENUM('pending', 'active', 'suspended', 'removed'),
        allowNull: false,
        defaultValue: 'pending',
      },
      employmentType: { type: DataTypes.STRING(40), allowNull: true },
      joinedAt: { type: DataTypes.DATE, allowNull: true },
    },
    { tableName: 'clinic_memberships', timestamps: true }
  );
