'use strict';

module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'AuditLog',
    {
      id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
      userId: { type: DataTypes.INTEGER, allowNull: true },
      clinicId: { type: DataTypes.INTEGER, allowNull: true },
      action: { type: DataTypes.STRING(80), allowNull: false },
      entityType: { type: DataTypes.STRING(60), allowNull: true },
      entityId: { type: DataTypes.STRING(60), allowNull: true },
      ipAddress: { type: DataTypes.STRING(64), allowNull: true },
      userAgent: { type: DataTypes.STRING(255), allowNull: true },
      metadata: { type: DataTypes.JSON, allowNull: true },
    },
    { tableName: 'audit_logs', timestamps: true, updatedAt: false }
  );
