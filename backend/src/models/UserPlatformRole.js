'use strict';

// Links a user to a platform-level role (super_admin, patient). Clinic roles live in ClinicMembership.
module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'UserPlatformRole',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      userId: { type: DataTypes.INTEGER, allowNull: false },
      roleId: { type: DataTypes.INTEGER, allowNull: false },
    },
    { tableName: 'user_platform_roles', timestamps: true }
  );
