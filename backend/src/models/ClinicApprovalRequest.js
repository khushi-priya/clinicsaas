'use strict';

module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'ClinicApprovalRequest',
    {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      clinicId: { type: DataTypes.INTEGER, allowNull: false, unique: true },
      status: { type: DataTypes.ENUM('pending', 'approved', 'rejected'), allowNull: false, defaultValue: 'pending' },
      reviewedBy: { type: DataTypes.INTEGER, allowNull: true },
      reviewedAt: { type: DataTypes.DATE, allowNull: true },
      rejectionReason: { type: DataTypes.TEXT, allowNull: true },
    },
    { tableName: 'clinic_approval_requests', timestamps: true }
  );
