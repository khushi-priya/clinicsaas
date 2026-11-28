'use strict';

module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'Role',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      // null for platform-level roles and for the shared clinic system role templates
      clinicId: { type: DataTypes.INTEGER, allowNull: true },
      name: { type: DataTypes.STRING(100), allowNull: false },
      slug: { type: DataTypes.STRING(100), allowNull: false },
      description: { type: DataTypes.STRING(255), allowNull: true },
      roleType: { type: DataTypes.ENUM('system', 'custom'), allowNull: false, defaultValue: 'custom' },
      // platform = super_admin / patient, clinic = everything that lives inside a clinic
      scope: { type: DataTypes.ENUM('platform', 'clinic'), allowNull: false, defaultValue: 'clinic' },
      isSystem: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    { tableName: 'roles', timestamps: true }
  );
